/**
 * 拒否監査の失敗時の扱い (WP-P1-AUD-030 / OBS-02)。
 *
 * 拒否は利用者へ返っているので、画面は正常に見える。
 * **記録が欠けていることだけが、どこにも現れない。**
 *
 * ここが固定すること:
 *   1. どの失敗でも record() は reject しない(拒否の結果を覆さない)
 *   2. 失敗は必ず onError へ渡る(無音にしない)
 *   3. どこで失敗したかを区別できる(connect / write / release)
 */
import { describe, it, expect, vi } from 'vitest';
import {
  PoolDenialRecorder,
  type DenialAuditFailureHandler,
  type DenialAuditFailureStage,
} from '../../services/api/src/common/audit/denial-recorder';
import type { AuditEventInput } from '../../services/api/src/common/audit/audit';

type PoolArg = ConstructorParameters<typeof PoolDenialRecorder>[0];

const deniedEvent = (): AuditEventInput =>
  ({
    eventType: 'auth.login.denied',
    organizationId: '00000000-0000-4000-8000-000000000001',
    actorType: 'user',
    action: 'login',
    outcome: 'denied',
    policyDecision: { rule: 'auth.login.failed' },
  }) as unknown as AuditEventInput;

/** BEGIN(1) / set_config(2) / INSERT(3) / COMMIT(4) の順に呼ばれる。 */
function fakeClient(options: { failOnCall?: number; releaseThrows?: boolean } = {}) {
  let calls = 0;
  const query = vi.fn(async (sql: string) => {
    calls += 1;
    if (options.failOnCall === calls) throw new Error(`db failure at ${sql}`);
    return { rows: [] };
  });
  const release = vi.fn(() => {
    if (options.releaseThrows) throw new Error('release failed');
  });
  return { query, release };
}

function fakePool(connect: () => Promise<unknown>): PoolArg {
  return { connect: vi.fn(connect) } as unknown as PoolArg;
}

describe('PoolDenialRecorder failure handling', () => {
  it('records successfully without reporting a failure', async () => {
    const client = fakeClient();
    const onError = vi.fn();
    const recorder = new PoolDenialRecorder(
      fakePool(async () => client),
      onError,
    );

    await expect(recorder.record('org', deniedEvent())).resolves.toBeUndefined();

    expect(onError).not.toHaveBeenCalled();
    expect(client.query).toHaveBeenCalledWith('BEGIN');
    expect(client.query).toHaveBeenCalledWith('COMMIT');
    expect(client.release).toHaveBeenCalledTimes(1);
  });

  it('rolls back, reports a write failure, and keeps the denial', async () => {
    const client = fakeClient({ failOnCall: 3 });
    const onError = vi.fn<DenialAuditFailureHandler>();
    const recorder = new PoolDenialRecorder(
      fakePool(async () => client),
      onError,
    );

    await expect(recorder.record('org', deniedEvent())).resolves.toBeUndefined();

    expect(onError).toHaveBeenCalledTimes(1);
    const [error, context] = onError.mock.calls[0]!;
    expect(String(error)).toContain('db failure');
    expect(context).toEqual({ stage: 'write' satisfies DenialAuditFailureStage });
    expect(client.query).toHaveBeenCalledWith('ROLLBACK');
    expect(client.release).toHaveBeenCalledTimes(1);
  });

  it('reports a connect failure without releasing a client it never got', async () => {
    const onError = vi.fn<DenialAuditFailureHandler>();
    const recorder = new PoolDenialRecorder(
      fakePool(async () => {
        throw new Error('connection refused');
      }),
      onError,
    );

    await expect(recorder.record('org', deniedEvent())).resolves.toBeUndefined();

    expect(onError).toHaveBeenCalledTimes(1);
    expect(onError.mock.calls[0]![1]).toEqual({ stage: 'connect' });
  });

  it('does not throw when the handler itself throws', async () => {
    const client = fakeClient({ failOnCall: 3 });
    const recorder = new PoolDenialRecorder(
      fakePool(async () => client),
      () => {
        throw new Error('logger exploded');
      },
    );

    await expect(recorder.record('org', deniedEvent())).resolves.toBeUndefined();
  });

  it('reports a release failure and still keeps the denial', async () => {
    const client = fakeClient({ releaseThrows: true });
    const onError = vi.fn<DenialAuditFailureHandler>();
    const recorder = new PoolDenialRecorder(
      fakePool(async () => client),
      onError,
    );

    await expect(recorder.record('org', deniedEvent())).resolves.toBeUndefined();

    expect(onError).toHaveBeenCalledTimes(1);
    expect(onError.mock.calls[0]![1]).toEqual({ stage: 'release' });
  });

  it('stays silent but never throws when no handler is wired', async () => {
    const recorder = new PoolDenialRecorder(
      fakePool(async () => {
        throw new Error('connection refused');
      }),
    );

    await expect(recorder.record('org', deniedEvent())).resolves.toBeUndefined();
  });
});
