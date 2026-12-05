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
 * 4. **同じ添付を同時に処理しない。** 昇格は「実体を書く」と「DBを更新する」に跨る。
 *    二者が交差すると**配信鍵のbytesと `checksum_sha256` が食い違う**ため、
 *    添付1件ごとの助言ロックを掴んだ者だけが昇格を進める。掴めなかった者は
 *    待たずに次の周回へ回す。削除も同じ鍵を取るので、消したものが書き戻らない。
 */
export interface ScanSummary {
  scanned: number;
  clean: number;
  infected: number;
  /** 判定できず pending のまま残した件数。滞留の監視対象。 */
  deferred: number;
  /** 完全性を満たせず failed にした件数。配信しない。 */
  failed: number;
  /** 他のワーカーまたは削除が同じ添付を処理中で、今回は触らなかった件数。 */
  skipped: number;
}

type ScanOutcome = 'clean' | 'infected' | 'deferred' | 'failed' | 'skipped';

/**
 * 添付1件を直列化する助言ロックの鍵。
 *
 * **削除経路(`CollaborationService.deleteAttachment`)と同じ式でなければならない。**
 * ずれると「消したのに走査中のスキャナが配信鍵を書き戻す」が起きる(ADR-0031)。
 * 式の一致は `tests/security/attachment-delete.test.ts` が固定している。
 */
const ATTACHMENT_LOCK_KEY = `hashtextextended('attachment:' || $1::uuid::text, 0)`;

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
    const summary: ScanSummary = {
      scanned: 0,
      clean: 0,
      infected: 0,
      deferred: 0,
      failed: 0,
      skipped: 0,
    };
    // **周回で借りる接続は1本だけ。** 候補の取得も、添付のロックも、
    // 状態の読み書きもこの接続で行う。
    //
    // 助言ロックは接続に属するため、書き込みのために別の接続を借りると
    // 「ロックを持つ接続」と「借り直す接続」の2本を同時に握ることになる。
    // ワーカーは30秒ごとに周回を重ねる(services/worker/src/main.ts)ので、
    // プール上限(5)に達すると、どの周回も次の接続を待ったまま止まる —
    // 解放に到達できないため永久に解けない。1本で完結させればこの循環は作れない。
    const client = await this.pool.connect();
    try {
      const rows = await this.claim(client);
      summary.scanned = rows.length;

      for (const row of rows) {
        if (!(await this.tryLockAttachment(client, row.id))) {
          // 他のワーカーが昇格中、または削除が実体の削除と直列化している。
          // **待たない。** 待つと1件の詰まりが周回全体を止める。
          summary.skipped += 1;
          continue;
        }
        let outcome: ScanOutcome;
        try {
          outcome = await this.scanOne(client, row);
        } finally {
          await this.unlockAttachment(client, row.id);
        }
        if (outcome === 'skipped') {
          summary.skipped += 1;
          continue;
        }
        summary[outcome] += 1;
        recordAttachmentScan(outcome);
      }
    } finally {
      client.release();
    }
    return summary;
  }

  /**
   * 添付1件のロックを**待たずに**取る。
   *
   * `pg_try_advisory_lock` はトランザクションに縛られない(セッションが持つ)ため、
   * 「実体を書く」から「DBを更新する」までを1つの区間にできる。
   * 行ロック(`FOR UPDATE`)では SELECT 限定の RLS 例外の内側で取れず、
   * また実体の書き込み中にトランザクションを開いたままにすることになる。
   */
  private async tryLockAttachment(client: pg.PoolClient, attachmentId: string): Promise<boolean> {
    const { rows } = await client.query<{ locked: boolean }>(
      `SELECT pg_try_advisory_lock(${ATTACHMENT_LOCK_KEY}) AS locked`,
      [attachmentId],
    );
    return rows[0]?.locked === true;
  }

  private async unlockAttachment(client: pg.PoolClient, attachmentId: string): Promise<void> {
    try {
      await client.query(`SELECT pg_advisory_unlock(${ATTACHMENT_LOCK_KEY})`, [attachmentId]);
    } catch (error) {
      // 接続が切れればサーバ側で解放される。ここで落とすと結果の記録まで
      // 巻き添えになるため、警告に留める。
      this.logger.warn('attachment lock could not be released', {
        errorMessage: describe(error),
      });
    }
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
   * ここで返すのは**候補**に過ぎない。実際に処理してよいかは、1件ごとに
   * 助言ロックを取ったうえで状態を読み直して決める(`scanPending`)。
   * 候補が重複しても、ロックを掴めなかった側は触らずに次へ回る。
   */
  private async claim(client: pg.PoolClient): Promise<PendingRow[]> {
    try {
      await client.query('BEGIN');
      await client.query("SELECT set_config('app.scanner', 'on', true)");
      const { rows } = await client.query<PendingRow>(
        `SELECT id, organization_id, storage_key, quarantine_key, content_type,
                file_name, size_bytes, COALESCE(scan_attempts, 0) AS scan_attempts
           FROM ticket_attachment
          WHERE scan_status = 'pending'
            AND deleted_at IS NULL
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
    }
  }

  private async scanOne(client: pg.PoolClient, row: PendingRow): Promise<ScanOutcome> {
    return withSpan(
      'attachment.scan',
      { 'attachment.size_bytes': Number(row.size_bytes) },
      async () => {
        // **ロックの内側で状態を取り直す。** claim からここまでに削除・昇格が
        // 起きていれば、実体を読まず、書かず、結果も書かない。
        if (!(await this.stillPending(client, row))) return 'skipped';

        // 検疫鍵があればそこが「クライアントが書ける唯一の場所」。無ければ旧行(昇格前のデータ)。
        const sourceKey = row.quarantine_key ?? row.storage_key;
        let content: Buffer;
        try {
          content = await this.storage.getObject(sourceKey);
        } catch (error) {
          // 実体を読めない。アップロードが完了していない可能性がある。
          // **clean にはしない。**
          await this.recordAttempt(client, row, `実体を取得できません: ${describe(error)}`);
          return 'deferred';
        }

        if (content.length !== Number(row.size_bytes)) {
          // 署名付きPUTで Content-Length を縛っているため、ここに来るのは異常である。
          // 再試行しても直らないので終端にする(配信しない)。
          await this.recordIntegrityFailure(
            client,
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
              await this.recordAttempt(client, row, `配信鍵へ昇格できません: ${describe(error)}`);
              return 'deferred';
            }
          }
          // 旧行(検疫鍵が無い)は、実体が既に配信鍵にある。ハッシュだけ記録する。
          if (!(await this.recordPromotion(client, row, checksum))) {
            // **書いた実体を取り消す。** 更新できなかった=行が消えた/状態が変わった。
            // 実体だけ残すと、削除したはずの内容が配信鍵に居座る。
            if (row.quarantine_key) await this.removeDeliveryObject(row.storage_key);
            this.logger.warn('attachment promotion abandoned', {
              errorMessage: '行の状態が変わったため昇格を取りやめました',
            });
            return 'skipped';
          }
          if (row.quarantine_key) await this.discardQuarantine(row);
          return 'clean';
        }

        if (verdict.status === 'infected') {
          await this.recordResult(client, row, 'infected', verdict.signature);
          // **検体名はログに出すが、ファイル名は出さない。**
          // ファイル名には業務情報が含まれる(「2026年度_人事評価.xlsx」等)。
          this.logger.error('infected attachment detected', undefined, {
            errorMessage: verdict.signature,
          });
          return 'infected';
        }

        // 判定できなかった。pending のまま残して再試行する。
        await this.recordAttempt(client, row, verdict.reason);
        this.logger.warn('attachment scan deferred', { errorMessage: verdict.reason });
        return 'deferred';
      },
    );
  }

  /**
   * 昇格(配信鍵へのコピー)が済んだ添付を clean にし、ハッシュと昇格時刻を記録する。
   *
   * **条件付きで更新する。** `pending` のまま残っている行だけを clean にする。
   * 0行なら誰かが行を消した/状態を変えたので、監査も書かずに `false` を返す
   * (消えた添付を「昇格した」と記録しない)。
   */
  private async recordPromotion(
    client: pg.PoolClient,
    row: PendingRow,
    checksum: string,
  ): Promise<boolean> {
    return this.withOrg(client, row.organization_id, async (tx) => {
      const { rowCount } = await tx.query(
        `UPDATE ticket_attachment
            SET scan_status = 'clean', scanned_at = $2, scan_signature = NULL,
                checksum_sha256 = $3, promoted_at = $2,
                scan_attempts = COALESCE(scan_attempts, 0) + 1, scan_last_error = NULL
          WHERE id = $1 AND scan_status = 'pending' AND deleted_at IS NULL`,
        [row.id, this.now(), checksum],
      );
      if (rowCount !== 1) return false;
      await this.recordAudit(tx, row, 'attachment.promoted', 'success');
      return true;
    });
  }

  /**
   * ロック取得後に、行がまだ `pending` で削除されていないことを確かめる。
   * 削除は同じ鍵のロックを取るため、この判定は処理のあいだ安定している。
   */
  private async stillPending(client: pg.PoolClient, row: PendingRow): Promise<boolean> {
    return this.withOrg(client, row.organization_id, async (tx) => {
      const { rows } = await tx.query<{ scan_status: string; deleted_at: Date | null }>(
        `SELECT scan_status, deleted_at FROM ticket_attachment WHERE id = $1`,
        [row.id],
      );
      const found = rows[0];
      return found !== undefined && found.deleted_at === null && found.scan_status === 'pending';
    });
  }

  /** 中止した昇格の実体を消す。**残すと「消したはずの内容」が読める。** */
  private async removeDeliveryObject(key: string): Promise<void> {
    try {
      await this.storage.deleteObject(key);
    } catch (error) {
      // 消せないと孤児になる。clean にしていないので配信はされないが、
      // 保管側に残るため警告に留めて棚卸しの対象にする。
      this.logger.error('aborted promotion left a delivery object', {
        errorMessage: describe(error),
      });
    }
  }

  /** 完全性を満たせない添付を終端にする(配信しない)。 */
  private async recordIntegrityFailure(
    client: pg.PoolClient,
    row: PendingRow,
    reason: string,
  ): Promise<void> {
    await this.withOrg(client, row.organization_id, async (tx) => {
      await tx.query(
        `UPDATE ticket_attachment
            SET scan_status = 'failed', scanned_at = $2, scan_attempts = COALESCE(scan_attempts, 0) + 1,
                scan_last_error = $3
          WHERE id = $1 AND deleted_at IS NULL`,
        [row.id, this.now(), reason.slice(0, 1000)],
      );
      await this.recordAudit(tx, row, 'attachment.integrity_failed', 'failure');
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
    client: pg.PoolClient,
    row: PendingRow,
    status: 'clean' | 'infected',
    signature: string | null,
  ): Promise<void> {
    await this.withOrg(client, row.organization_id, async (tx) => {
      await tx.query(
        `UPDATE ticket_attachment
            SET scan_status = $2, scanned_at = $3, scan_signature = $4,
                scan_attempts = COALESCE(scan_attempts, 0) + 1, scan_last_error = NULL
          WHERE id = $1 AND deleted_at IS NULL`,
        [row.id, status, this.now(), signature],
      );
    });
  }

  /** 判定できなかった場合。`scan_status` は `pending` のまま動かさない。 */
  private async recordAttempt(
    client: pg.PoolClient,
    row: PendingRow,
    reason: string,
  ): Promise<void> {
    await this.withOrg(client, row.organization_id, async (tx) => {
      await tx.query(
        `UPDATE ticket_attachment
            SET scan_attempts = COALESCE(scan_attempts, 0) + 1,
                scan_last_error = $2
          WHERE id = $1 AND deleted_at IS NULL`,
        [row.id, reason.slice(0, 1000)],
      );
    });
  }

  /**
   * 対象組織のコンテキストで1トランザクション実行する。
   *
   * **接続は呼び出し側が持っているものを使う**(借り直さない)。
   * ロックを掴んでいる接続と同じ接続で書くことが、直列化の前提である。
   */
  private async withOrg<T>(
    client: pg.PoolClient,
    organizationId: string,
    fn: (tx: pg.PoolClient) => Promise<T>,
  ): Promise<T> {
    try {
      await client.query('BEGIN');
      await client.query('SELECT set_config($1, $2, true)', ['app.current_org', organizationId]);
      const out = await fn(client);
      await client.query('COMMIT');
      return out;
    } catch (error) {
      await client.query('ROLLBACK').catch(() => undefined);
      throw error;
    }
  }
}

function describe(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
