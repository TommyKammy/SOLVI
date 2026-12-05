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
 * 実行: npx tsx tools/backfill_attachment_integrity.ts [--apply]
 */
import { createHash, randomUUID } from 'node:crypto';
import pg from 'pg';
import { S3CompatibleStorage } from '@solvi/shared';

interface CandidateRow {
  id: string;
  organization_id: string;
  storage_key: string;
  size_bytes: string;
}

function env(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} が未設定です`);
  return value;
}

async function main(): Promise<void> {
  const apply = process.argv.includes('--apply');
  const pool = new pg.Pool({
    connectionString: process.env.DATABASE_ADMIN_URL ?? env('DATABASE_URL'),
    max: 2,
  });
  const storage = new S3CompatibleStorage({
    endpoint: env('S3_ENDPOINT'),
    bucket: env('S3_BUCKET_ATTACHMENTS'),
    accessKey: env('S3_ACCESS_KEY'),
    secretKey: env('S3_SECRET_KEY'),
    region: process.env.S3_REGION ?? 'ap-northeast-1',
    publicEndpoint: process.env.S3_PUBLIC_ENDPOINT || undefined,
  });

  const { rows } = await pool.query<CandidateRow>(
    `SELECT id, organization_id, storage_key, size_bytes
       FROM ticket_attachment
      WHERE scan_status = 'clean' AND (checksum_sha256 IS NULL OR promoted_at IS NULL)
      ORDER BY created_at`,
  );

  const summary = { candidates: rows.length, verified: 0, failed: 0, missing: 0 };
  for (const row of rows) {
    let content: Buffer;
    try {
      content = await storage.getObject(row.storage_key);
    } catch {
      summary.missing += 1;
      if (apply) await markFailed(pool, row, '配信鍵の実体を取得できません');
      continue;
    }
    if (content.length !== Number(row.size_bytes)) {
      summary.failed += 1;
      if (apply) await markFailed(pool, row, '実体と申告サイズが一致しません');
      continue;
    }
    summary.verified += 1;
    if (apply) {
      const checksum = createHash('sha256').update(content).digest('hex');
      await pool.query(
        `UPDATE ticket_attachment SET checksum_sha256 = $2, promoted_at = now() WHERE id = $1`,
        [row.id, checksum],
      );
    }
  }

  console.log(
    `${apply ? 'APPLY' : 'DRY-RUN'} 対象=${summary.candidates} 検証OK=${summary.verified} サイズ不一致=${summary.failed} 実体なし=${summary.missing}`,
  );
  if (!apply && summary.candidates > 0) {
    console.log('書き込むには --apply を付けて再実行してください。');
  }
  await pool.end();
}

/** 再計算できない行は failed にし、監査に残す(配信しない)。 */
async function markFailed(pool: pg.Pool, row: CandidateRow, reason: string): Promise<void> {
  await pool.query(
    `UPDATE ticket_attachment
        SET scan_status = 'failed', scanned_at = now(), scan_last_error = $2
      WHERE id = $1`,
    [row.id, reason.slice(0, 1000)],
  );
  await pool.query(
    `INSERT INTO audit_event
       (event_id, event_type, organization_id, actor_type, action, outcome, after_state)
     VALUES ($1, 'attachment.integrity_failed', $2, 'system', 'attachment.backfill', 'failure', $3)`,
    [
      randomUUID(),
      row.organization_id,
      JSON.stringify({ attachmentId: row.id, sizeBytes: Number(row.size_bytes) }),
    ],
  );
}

main().catch((error) => {
  console.error('バックフィルに失敗しました', error);
  process.exit(1);
});
