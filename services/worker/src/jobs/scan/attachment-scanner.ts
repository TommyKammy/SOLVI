import { createHash, randomUUID } from 'node:crypto';
import type pg from 'pg';
import {
  ClamAvScanner,
  withSpan,
  recordAttachmentScan,
  type Logger,
  type ObjectStorage,
} from '@solvi/shared';

/**
 * 添付ファイルのウイルススキャンと検査済みbytesの昇格
 * (WP-P2-SCAN-011 / WP-P1-SEC-036 / FR-TKT-005 / ADR-0031)。
 *
 * `scan_status` が `pending` の添付を拾い、ClamAV へ流す。**昇格は clean のときだけ**行う。
 *
 * 設計の中心:
 *
 * 1. **clean を安売りしない。** ダウンロードURLは `clean` でなければ発行されない。
 *    スキャナへ到達できない・応答が解釈できない・サイズが違う — いずれも clean にしない。
 * 2. **検査したbytesだけを配信する。** 検疫鍵(`quarantine_key`)の実体を読み、
 *    SHA-256 とサイズを確かめ、**配信鍵(`storage_key`)へコピーした後にだけ** clean にする。
 *    クライアントは配信鍵へ書き込めない(署名付きPUTは検疫鍵にだけ発行される)。
 * 3. **失敗は終端にする。** サイズ不一致・ハッシュ未取得は `failed`。再試行しても直らない。
 */
export interface ScanSummary {
  scanned: number;
  clean: number;
  infected: number;
  /** 判定できず pending のまま残した件数。滞留の監視対象。 */
  deferred: number;
  /** 完全性を満たせず failed にした件数。配信しない。 */
  failed: number;
}

export interface AttachmentScannerOptions {
  /** 1回で処理する件数。大きくすると1件の詰まりが後続を巻き込む。 */
  batchSize?: number;
  /** 再試行の上限。超えたものは人が見る必要がある。 */
  maxAttempts?: number;
  now?: () => Date;
}

interface PendingRow {
  id: string;
  organization_id: string;
  storage_key: string;
  quarantine_key: string | null;
  content_type: string;
  file_name: string;
  size_bytes: string;
  scan_attempts: number;
}

export class AttachmentScanner {
  private readonly batchSize: number;
  private readonly maxAttempts: number;
  private readonly now: () => Date;

  constructor(
    private readonly pool: pg.Pool,
    private readonly storage: ObjectStorage,
    private readonly scanner: ClamAvScanner,
    private readonly logger: Logger,
    options: AttachmentScannerOptions = {},
  ) {
    this.batchSize = options.batchSize ?? 5;
    this.maxAttempts = options.maxAttempts ?? 10;
    this.now = options.now ?? (() => new Date());
  }

  async scanPending(): Promise<ScanSummary> {
    const summary: ScanSummary = { scanned: 0, clean: 0, infected: 0, deferred: 0, failed: 0 };
    const rows = await this.claim();
    summary.scanned = rows.length;

    for (const row of rows) {
      const outcome = await this.scanOne(row);
      summary[outcome] += 1;
      recordAttachmentScan(outcome);
    }
    return summary;
  }

  /**
   * 未スキャンの添付を取得する。
   *
   * 組織を横断するため、登録制の読み取り専用例外を使う
   * (migration 0012 / 02.18 §3.3)。**`app.dispatcher` は流用しない** —
   * 流用すると Outbox 用に許した越境が添付にも効くことになる。
   *
   * ここで読めるのはメタデータだけである。実体はオブジェクトストレージにあり、
   * 結果の書き戻しは対象組織のコンテキストで行う。
   *
   * **行ロック(`FOR UPDATE SKIP LOCKED`)は使わない。**
   * PostgreSQL はロック句を伴う SELECT に UPDATE ポリシーも要求するため、
   * SELECT限定の例外では通らない。ロックを通すには例外を UPDATE まで
   * 広げる必要があり、それは「読めるが書けない」という制限を捨てることになる。
   *
   * ロックが無いと、ワーカーを複数動かしたとき同じ添付を二重にスキャンしうる。
   * ただし**二重スキャンは無害である** — 同じ内容には同じ判定が出て、
   * 昇格も同じ鍵への同じbytesの書き込みになる(冪等)。
   */
  private async claim(): Promise<PendingRow[]> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      await client.query("SELECT set_config('app.scanner', 'on', true)");
      const { rows } = await client.query<PendingRow>(
        `SELECT id, organization_id, storage_key, quarantine_key, content_type,
                file_name, size_bytes, COALESCE(scan_attempts, 0) AS scan_attempts
           FROM ticket_attachment
          WHERE scan_status = 'pending'
            AND COALESCE(scan_attempts, 0) < $2
          ORDER BY created_at
          LIMIT $1`,
        [this.batchSize, this.maxAttempts],
      );
      await client.query('COMMIT');
      return rows;
    } catch (error) {
      await client.query('ROLLBACK').catch(() => undefined);
      throw error;
    } finally {
      client.release();
    }
  }

  private async scanOne(row: PendingRow): Promise<'clean' | 'infected' | 'deferred' | 'failed'> {
    return withSpan(
      'attachment.scan',
      { 'attachment.size_bytes': Number(row.size_bytes) },
      async () => {
        // 検疫鍵があればそこが「クライアントが書ける唯一の場所」。無ければ旧行(昇格前のデータ)。
        const sourceKey = row.quarantine_key ?? row.storage_key;
        let content: Buffer;
        try {
          content = await this.storage.getObject(sourceKey);
        } catch (error) {
          // 実体を読めない。アップロードが完了していない可能性がある。
          // **clean にはしない。**
          await this.recordAttempt(row, `実体を取得できません: ${describe(error)}`);
          return 'deferred';
        }

        if (content.length !== Number(row.size_bytes)) {
          // 署名付きPUTで Content-Length を縛っているため、ここに来るのは異常である。
          // 再試行しても直らないので終端にする(配信しない)。
          await this.recordIntegrityFailure(
            row,
            'アップロードされた実体と申告サイズが一致しません',
          );
          return 'failed';
        }

        const verdict = await this.scanner.scan(content);

        if (verdict.status === 'clean') {
          const checksum = createHash('sha256').update(content).digest('hex');
          if (row.quarantine_key) {
            try {
              // **検査したbytesを配信鍵へ書く。** 以後、配信はこの鍵からだけ行う。
              await this.storage.putObject(row.storage_key, content, row.content_type);
            } catch (error) {
              // 昇格できていないので clean にしない。検疫のまま再試行する。
              await this.recordAttempt(row, `配信鍵へ昇格できません: ${describe(error)}`);
              return 'deferred';
            }
          }
          // 旧行(検疫鍵が無い)は、実体が既に配信鍵にある。ハッシュだけ記録する。
          await this.recordPromotion(row, checksum);
          if (row.quarantine_key) await this.discardQuarantine(row);
          return 'clean';
        }

        if (verdict.status === 'infected') {
          await this.recordResult(row, 'infected', verdict.signature);
          // **検体名はログに出すが、ファイル名は出さない。**
          // ファイル名には業務情報が含まれる(「2026年度_人事評価.xlsx」等)。
          this.logger.error('infected attachment detected', undefined, {
            errorMessage: verdict.signature,
          });
          return 'infected';
        }

        // 判定できなかった。pending のまま残して再試行する。
        await this.recordAttempt(row, verdict.reason);
        this.logger.warn('attachment scan deferred', { errorMessage: verdict.reason });
        return 'deferred';
      },
    );
  }

  /** 昇格(配信鍵へのコピー)が済んだ添付を clean にし、ハッシュと昇格時刻を記録する。 */
  private async recordPromotion(row: PendingRow, checksum: string): Promise<void> {
    await this.withOrg(row.organization_id, async (client) => {
      await client.query(
        `UPDATE ticket_attachment
            SET scan_status = 'clean', scanned_at = $2, scan_signature = NULL,
                checksum_sha256 = $3, promoted_at = $2,
                scan_attempts = COALESCE(scan_attempts, 0) + 1, scan_last_error = NULL
          WHERE id = $1`,
        [row.id, this.now(), checksum],
      );
      await this.recordAudit(client, row, 'attachment.promoted', 'success');
    });
  }

  /** 完全性を満たせない添付を終端にする(配信しない)。 */
  private async recordIntegrityFailure(row: PendingRow, reason: string): Promise<void> {
    await this.withOrg(row.organization_id, async (client) => {
      await client.query(
        `UPDATE ticket_attachment
            SET scan_status = 'failed', scanned_at = $2, scan_attempts = COALESCE(scan_attempts, 0) + 1,
                scan_last_error = $3
          WHERE id = $1`,
        [row.id, this.now(), reason.slice(0, 1000)],
      );
      await this.recordAudit(client, row, 'attachment.integrity_failed', 'failure');
    });
    this.logger.error('attachment integrity check failed', undefined, { errorMessage: reason });
  }

  /**
   * 監査イベントを書く。actor は system。
   *
   * ファイル名・ハッシュ値は入れない(02.17 §4)。参照IDとサイズだけを残す。
   */
  private async recordAudit(
    client: pg.PoolClient,
    row: PendingRow,
    eventType: string,
    outcome: 'success' | 'failure',
  ): Promise<void> {
    await client.query(
      `INSERT INTO audit_event
         (event_id, event_type, organization_id, actor_type, action, outcome, after_state)
       VALUES ($1, $2, $3, 'system', 'attachment.scan', $4, $5)`,
      [
        randomUUID(),
        eventType,
        row.organization_id,
        outcome,
        JSON.stringify({ attachmentId: row.id, sizeBytes: Number(row.size_bytes) }),
      ],
    );
  }

  /** 検疫オブジェクトを消す。消せなくても clean は維持し、孤児として棚卸しに回す。 */
  private async discardQuarantine(row: PendingRow): Promise<void> {
    if (!row.quarantine_key) return;
    try {
      await this.storage.deleteObject(row.quarantine_key);
    } catch (error) {
      this.logger.warn('quarantine object could not be removed', { errorMessage: describe(error) });
    }
  }

  private async recordResult(
    row: PendingRow,
    status: 'clean' | 'infected',
    signature: string | null,
  ): Promise<void> {
    await this.withOrg(row.organization_id, async (client) => {
      await client.query(
        `UPDATE ticket_attachment
            SET scan_status = $2, scanned_at = $3, scan_signature = $4,
                scan_attempts = COALESCE(scan_attempts, 0) + 1, scan_last_error = NULL
          WHERE id = $1`,
        [row.id, status, this.now(), signature],
      );
    });
  }

  /** 判定できなかった場合。`scan_status` は `pending` のまま動かさない。 */
  private async recordAttempt(row: PendingRow, reason: string): Promise<void> {
    await this.withOrg(row.organization_id, async (client) => {
      await client.query(
        `UPDATE ticket_attachment
            SET scan_attempts = COALESCE(scan_attempts, 0) + 1,
                scan_last_error = $2
          WHERE id = $1`,
        [row.id, reason.slice(0, 1000)],
      );
    });
  }

  private async withOrg(
    organizationId: string,
    fn: (client: pg.PoolClient) => Promise<void>,
  ): Promise<void> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      await client.query('SELECT set_config($1, $2, true)', ['app.current_org', organizationId]);
      await fn(client);
      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK').catch(() => undefined);
      throw error;
    } finally {
      client.release();
    }
  }
}

function describe(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
