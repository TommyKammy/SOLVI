/**
 * 既存添付の完全性バックフィル (WP-P1-SEC-037 / ADR-0031)
 *
 * 既存の clean 行は checksum_sha256 と promoted_at を持たない。配信条件を
 * 「clean かつ昇格済み」に変えたため、このままでは**配信できない**。
 * このツールは配信鍵の実体を読み、SHA-256 とサイズを記録する。
 *
 * - 既定は dry-run。`--apply` で書き込む。
 * - 取得できない・サイズ不一致の行は `failed` にする(fail closed。配信しない)。
 * - 冪等: 既に checksum/promoted_at を持つ行は対象外。
 *
 * **接続は全組織を見られるものでなければならない。**
 * 対象行は組織を横断して選ぶが、`ticket_attachment` は RLS で
 * `organization_id = app_current_org()` に絞られている。RLS を越えられない
 * ロールで実行すると、**対象が0件に見えたまま成功する**(そして未処理の clean 行が
 * 残り、migration 0045 が落ちる)。そのため `DATABASE_ADMIN_URL` を必須にし、
 * 実行前にロールの属性を確かめて、越えられなければ拒否する。
 *
 * 実行: npx tsx tools/backfill_attachment_integrity.ts [--apply]
 */
import { createHash, randomUUID } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import pg from 'pg';
import { S3CompatibleStorage } from '@solvi/shared';

export interface CandidateRow {
  id: string;
  organization_id: string;
  storage_key: string;
  size_bytes: string;
}

export interface BackfillSummary {
  candidates: number;
  verified: number;
  failed: number;
  missing: number;
}

export interface BackfillDeps {
  pool: pg.Pool;
  /** 配信鍵の読み出しだけを使う(検査で差し替えられるように絞る)。 */
  storage: Pick<S3CompatibleStorage, 'getObject'>;
  apply: boolean;
  log?: (line: string) => void;
}

/** 全組織を見られない接続で実行しようとした。呼び出し側は終了コードで区別する。 */
export class CrossTenantConnectionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'CrossTenantConnectionError';
  }
}

export interface RoleFacts {
  rolname: string;
  rolsuper: boolean;
  rolbypassrls: boolean;
}

function env(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} が未設定です`);
  return value;
}

/**
 * 接続ロールが RLS を越えられることを確かめる(実行前の関門)。
 *
 * `rolsuper` か `rolbypassrls` のどちらも false なら、越境の読み取りが
 * 静かに0件になるだけなので、**何も書かずに拒否する**。
 */
export async function assertCrossTenantConnection(
  client: pg.Pool | pg.PoolClient,
): Promise<RoleFacts> {
  const { rows } = await client.query<RoleFacts>(
    `SELECT rolname, rolsuper, rolbypassrls FROM pg_roles WHERE rolname = current_user`,
  );
  const role = rows[0];
  if (!role) throw new Error('接続ロールを特定できませんでした');
  if (!role.rolsuper && !role.rolbypassrls) {
    throw new CrossTenantConnectionError(
      `接続ロール ${role.rolname} は RLS を越えられません(rolsuper も rolbypassrls も false)。` +
        ' 対象は組織を横断して選ぶため、このロールのままでは0件と表示され、' +
        ' 未処理の clean 行が残ります。DATABASE_ADMIN_URL に管理者ロールを設定してください。',
    );
  }
  return role;
}

/**
 * 再計算できた行にハッシュと昇格時刻を記録する(冪等)。
 *
 * **更新と監査の記録は1つのトランザクションで行う**(AGENTS.md §1.7)。
 * 監査に残らなければ「いつ誰が完全性を確定したか」を後から示せない。
 * 対象は `clean` の行だけ。既に failed へ移った行は触らない。
 */
export async function markVerified(
  pool: pg.Pool,
  row: CandidateRow,
  checksum: string,
): Promise<boolean> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const updated = await client.query(
      `UPDATE ticket_attachment
          SET checksum_sha256 = $2, promoted_at = now()
        WHERE id = $1 AND scan_status = 'clean'`,
      [row.id, checksum],
    );
    if (updated.rowCount !== 1) {
      await client.query('ROLLBACK');
      return false;
    }
    await client.query(
      `INSERT INTO audit_event
         (event_id, event_type, organization_id, actor_type, action, outcome, after_state)
       VALUES ($1, 'attachment.backfilled', $2, 'system', 'attachment.backfill', 'success', $3)`,
      [
        randomUUID(),
        row.organization_id,
        JSON.stringify({ attachmentId: row.id, sizeBytes: Number(row.size_bytes) }),
      ],
    );
    await client.query('COMMIT');
    return true;
  } catch (error) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}

/**
 * 再計算できない行を failed にし、監査に残す(配信しない)。
 *
 * **状態の更新と監査の記録は1つのトランザクションで行う**(AGENTS.md §1.7)。
 * 別々に実行すると、監査のINSERTだけ失敗したときに
 * 「failed なのに根拠が無い」行が残り、しかも候補抽出は clean しか拾わないので
 * 再実行でも直せない。監査が書けなければ状態も戻す。
 */
export async function markFailed(
  pool: pg.Pool,
  row: CandidateRow,
  reason: string,
): Promise<boolean> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const updated = await client.query(
      `UPDATE ticket_attachment
          SET scan_status = 'failed', scanned_at = now(), scan_last_error = $2
        WHERE id = $1 AND scan_status = 'clean'`,
      [row.id, reason.slice(0, 1000)],
    );
    if (updated.rowCount !== 1) {
      // 既に failed へ移っている(--apply の再実行)。監査を二重に書かない。
      await client.query('ROLLBACK');
      return false;
    }
    await client.query(
      `INSERT INTO audit_event
         (event_id, event_type, organization_id, actor_type, action, outcome, after_state)
       VALUES ($1, 'attachment.integrity_failed', $2, 'system', 'attachment.backfill', 'failure', $3)`,
      [
        randomUUID(),
        row.organization_id,
        JSON.stringify({ attachmentId: row.id, sizeBytes: Number(row.size_bytes) }),
      ],
    );
    await client.query('COMMIT');
    return true;
  } catch (error) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}

export async function runBackfill(deps: BackfillDeps): Promise<BackfillSummary> {
  const { pool, storage, apply } = deps;
  const log = deps.log ?? (() => undefined);

  const { rows } = await pool.query<CandidateRow>(
    `SELECT id, organization_id, storage_key, size_bytes
       FROM ticket_attachment
      WHERE scan_status = 'clean' AND (checksum_sha256 IS NULL OR promoted_at IS NULL)
      ORDER BY created_at`,
  );

  const summary: BackfillSummary = {
    candidates: rows.length,
    verified: 0,
    failed: 0,
    missing: 0,
  };

  for (const row of rows) {
    let content: Buffer;
    try {
      content = await storage.getObject(row.storage_key);
    } catch {
      summary.missing += 1;
      if (apply && (await markFailed(pool, row, '配信鍵の実体を取得できません'))) {
        log(`failed ${row.id}: 実体なし`);
      }
      continue;
    }
    if (content.length !== Number(row.size_bytes)) {
      summary.failed += 1;
      if (apply && (await markFailed(pool, row, '実体と申告サイズが一致しません'))) {
        log(`failed ${row.id}: サイズ不一致`);
      }
      continue;
    }
    summary.verified += 1;
    if (apply) {
      const checksum = createHash('sha256').update(content).digest('hex');
      if (await markVerified(pool, row, checksum)) {
        log(`verified ${row.id}`);
      }
    }
  }

  return summary;
}

async function main(): Promise<void> {
  const apply = process.argv.includes('--apply');
  // **DATABASE_URL へは落とさない。** アプリケーションロールは RLS で絞られており、
  // 落とすと「0件」を成功として報告してしまう(未処理の clean 行が残る)。
  const pool = new pg.Pool({ connectionString: env('DATABASE_ADMIN_URL'), max: 2 });
  try {
    await assertCrossTenantConnection(pool);

    const storage = new S3CompatibleStorage({
      endpoint: env('S3_ENDPOINT'),
      bucket: env('S3_BUCKET_ATTACHMENTS'),
      accessKey: env('S3_ACCESS_KEY'),
      secretKey: env('S3_SECRET_KEY'),
      region: process.env.S3_REGION ?? 'ap-northeast-1',
      publicEndpoint: process.env.S3_PUBLIC_ENDPOINT || undefined,
    });

    const summary = await runBackfill({ pool, storage, apply });
    console.log(
      `${apply ? 'APPLY' : 'DRY-RUN'} 対象=${summary.candidates} 検証OK=${summary.verified} サイズ不一致=${summary.failed} 実体なし=${summary.missing}`,
    );
    if (!apply && summary.candidates > 0) {
      console.log('書き込むには --apply を付けて再実行してください。');
    }
  } finally {
    await pool.end();
  }
}

const invokedPath = process.argv[1] === undefined ? null : pathToFileURL(process.argv[1]).href;
if (invokedPath !== null && import.meta.url === invokedPath) {
  main().catch((error: unknown) => {
    if (error instanceof CrossTenantConnectionError) {
      // 設定の誤り。何も書いていないので、手順を直してから再実行すればよい。
      console.error(error.message);
      process.exit(2);
      return;
    }
    console.error('バックフィルに失敗しました', error);
    process.exit(1);
  });
}
