/**
 * 添付バックフィルの安全側の振る舞い (WP-P1-SEC-037 / ADR-0031)。
 *
 * 実DBを使う検査では「監査のINSERTだけを失敗させる」交差を作れない。
 * ここでは問い合わせを記録する足場を使い、**文の順序とトランザクション境界**を固定する。
 * 確かめたいのは次の2つ。
 *
 *   1. 状態の更新と監査の記録が**同じトランザクション**にあること
 *      (監査だけ失敗したときに「failed なのに根拠が無い」行を残さない)
 *   2. RLS を越えられない接続では**何もせずに拒否する**こと
 *      (越えられないと対象0件のまま成功し、未処理の clean 行が残る)
 */
import { describe, it, expect } from 'vitest';
import type pg from 'pg';
import {
  assertCrossTenantConnection,
  markFailed,
  markVerified,
  CrossTenantConnectionError,
  type CandidateRow,
} from '../../tools/backfill_attachment_integrity.js';

const ROW: CandidateRow = {
  id: '00000000-0000-4000-9000-0000000000aa',
  organization_id: '00000000-0000-4000-9000-000000000001',
  storage_key: 'attachments/old/a',
  size_bytes: '3',
};

interface Recorded {
  sql: string;
  values?: readonly unknown[];
}

interface StubOptions {
  rowCount?: number | null;
  failOn?: (sql: string) => Error | undefined;
  role?: { rolname: string; rolsuper: boolean; rolbypassrls: boolean };
}

/** 実行された文を記録し、指定した文だけを失敗させる足場。 */
function stubPool(options: StubOptions = {}): { pool: pg.Pool; executed: Recorded[] } {
  const executed: Recorded[] = [];
  const client = {
    query: async (
      sql: string,
      values?: readonly unknown[],
    ): Promise<{ rows: unknown[]; rowCount: number | null }> => {
      executed.push({ sql, values });
      const failure = options.failOn?.(sql);
      if (failure) throw failure;
      if (/FROM pg_roles/.test(sql)) {
        return { rows: options.role ? [options.role] : [], rowCount: 1 };
      }
      return { rows: [], rowCount: options.rowCount ?? 1 };
    },
    release: () => undefined,
  };
  return {
    pool: { connect: async () => client, query: client.query } as unknown as pg.Pool,
    executed,
  };
}

/** 各文の先頭語だけを取り出す(順序の検査用)。 */
function steps(executed: Recorded[]): string[] {
  return executed.map((entry) => entry.sql.trim().split(/\s+/, 1)[0]!.toUpperCase());
}

describe('failed への遷移と監査は同じトランザクションで行う', () => {
  it('**更新・監査・COMMIT の順に実行する**', async () => {
    const { pool, executed } = stubPool();

    await expect(markFailed(pool, ROW, '実体と申告サイズが一致しません')).resolves.toBe(true);

    expect(steps(executed)).toEqual(['BEGIN', 'UPDATE', 'INSERT', 'COMMIT']);
    // 監査には参照IDとサイズだけを入れる(ファイル名・ハッシュを入れない)。
    const audit = executed.find((entry) => entry.sql.includes('INSERT INTO audit_event'));
    expect(audit?.values?.[1]).toBe(ROW.organization_id);
    expect(audit?.values?.[2]).toContain(ROW.id);
  });

  it('**監査の記録に失敗したら状態の更新も戻す**(AGENTS.md §1.7)', async () => {
    const { pool, executed } = stubPool({
      failOn: (sql) =>
        sql.includes('INSERT INTO audit_event') ? new Error('audit unavailable') : undefined,
    });

    await expect(markFailed(pool, ROW, '実体なし')).rejects.toThrow('audit unavailable');

    // COMMIT が無いこと。ここが「失敗したのに failed だけ残る」の分岐点。
    expect(steps(executed)).toEqual(['BEGIN', 'UPDATE', 'INSERT', 'ROLLBACK']);
    expect(steps(executed)).not.toContain('COMMIT');
  });

  it('既に failed の行には監査を書かない(再実行で二重に記録しない)', async () => {
    const { pool, executed } = stubPool({ rowCount: 0 });

    await expect(markFailed(pool, ROW, '実体なし')).resolves.toBe(false);

    expect(steps(executed)).toEqual(['BEGIN', 'UPDATE', 'ROLLBACK']);
    expect(executed.some((entry) => entry.sql.includes('INSERT INTO audit_event'))).toBe(false);
  });

  it('clean の行だけを failed にする(冪等)', async () => {
    const { pool, executed } = stubPool();
    await markFailed(pool, ROW, '理由');
    const update = executed.find((entry) => entry.sql.includes('UPDATE ticket_attachment'));
    expect(update?.sql).toMatch(/scan_status = 'clean'/);
  });
});

describe('backfilled の記録も同じトランザクションで行う', () => {
  const CHECKSUM = 'a'.repeat(64);

  it('**更新・監査・COMMIT の順に実行する**', async () => {
    const { pool, executed } = stubPool();

    await expect(markVerified(pool, ROW, CHECKSUM)).resolves.toBe(true);

    expect(steps(executed)).toEqual(['BEGIN', 'UPDATE', 'INSERT', 'COMMIT']);
    const audit = executed.find((entry) => entry.sql.includes('INSERT INTO audit_event'));
    // 監査には参照IDとサイズだけを入れる(ハッシュ値も入れない)。
    expect(audit?.values?.[1]).toBe(ROW.organization_id);
    expect(audit?.values?.[2]).toContain(ROW.id);
    expect(audit?.values?.[2]).not.toContain(CHECKSUM);
  });

  it('**監査が書けなければ完全性の記録も戻す**', async () => {
    const { pool, executed } = stubPool({
      failOn: (sql) =>
        sql.includes('INSERT INTO audit_event') ? new Error('audit unavailable') : undefined,
    });

    await expect(markVerified(pool, ROW, CHECKSUM)).rejects.toThrow('audit unavailable');
    expect(steps(executed)).toEqual(['BEGIN', 'UPDATE', 'INSERT', 'ROLLBACK']);
  });

  it('clean でない行には書かない', async () => {
    const { pool, executed } = stubPool({ rowCount: 0 });

    await expect(markVerified(pool, ROW, CHECKSUM)).resolves.toBe(false);
    expect(steps(executed)).toEqual(['BEGIN', 'UPDATE', 'ROLLBACK']);
  });
});

describe('RLS を越えられない接続では実行しない', () => {
  it('**rolsuper も rolbypassrls も false なら拒否する**', async () => {
    const { pool, executed } = stubPool({
      role: { rolname: 'solvi_app', rolsuper: false, rolbypassrls: false },
    });

    await expect(assertCrossTenantConnection(pool)).rejects.toBeInstanceOf(
      CrossTenantConnectionError,
    );
    // 拒否した時点で終わる。業務データを読みにも行かない。
    expect(executed).toHaveLength(1);
  });

  it('エラーメッセージに、越えられないことと直し方が入る', async () => {
    const { pool } = stubPool({
      role: { rolname: 'solvi_app', rolsuper: false, rolbypassrls: false },
    });
    await expect(assertCrossTenantConnection(pool)).rejects.toThrow(
      /solvi_app.*RLS.*DATABASE_ADMIN_URL/s,
    );
  });

  it('rolsuper なら通る', async () => {
    const { pool } = stubPool({
      role: { rolname: 'postgres', rolsuper: true, rolbypassrls: false },
    });
    await expect(assertCrossTenantConnection(pool)).resolves.toMatchObject({ rolname: 'postgres' });
  });

  it('rolbypassrls なら通る', async () => {
    const { pool } = stubPool({
      role: { rolname: 'solvi_backfill', rolsuper: false, rolbypassrls: true },
    });
    await expect(assertCrossTenantConnection(pool)).resolves.toMatchObject({
      rolname: 'solvi_backfill',
    });
  });
});
