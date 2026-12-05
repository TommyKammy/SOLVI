import type pg from 'pg';
import { recordAuditEvent, type AuditEventInput } from './audit.js';

/**
 * 拒否イベントを業務トランザクションの**外**で記録する。
 *
 * なぜ分けるのか:
 *   成功時の監査は業務トランザクションと同一でなければならない(証跡なしで状態を変えないため)。
 *   一方、拒否時は業務処理がロールバックされる。同じトランザクションに書くと
 *   拒否の記録ごと消え、「拒否された操作が試みられた」という検知の材料が残らない。
 *
 *   拒否には状態変更が伴わないため、原子性を要求する理由がない。
 *   必要なのは「業務処理の成否によらず残ること」であり、独立した接続で書く。
 *
 * 失敗した場合は例外を投げない。監査の書き込み失敗を理由に、
 * 既に確定している「拒否」という結果を覆さない(拒否は拒否のまま返す)。
 * ただし握りつぶさない — 失敗は必ず `onError` へ渡し、呼出側がログとメトリクスに残す
 * (WP-P1-AUD-030 / OBS-02)。
 *
 * 接続の取得に失敗する場合も同じである。以前は `pool.connect()` が try の外にあり、
 * DB 不達時に拒否が 500 になっていた。
 */
export interface DenialRecorder {
  record(organizationId: string, input: AuditEventInput): Promise<void>;
}

/** 拒否監査のどこで失敗したか。ログとメトリクスの切り分けに使う。 */
export type DenialAuditFailureStage = 'connect' | 'write' | 'release';

export type DenialAuditFailureHandler = (
  error: unknown,
  context: { readonly stage: DenialAuditFailureStage },
) => void;

export class PoolDenialRecorder implements DenialRecorder {
  constructor(
    private readonly pool: pg.Pool,
    private readonly onError?: DenialAuditFailureHandler,
  ) {}

  async record(organizationId: string, input: AuditEventInput): Promise<void> {
    let client: pg.PoolClient;
    try {
      client = await this.pool.connect();
    } catch (error) {
      // 接続できない。拒否の結果は返し、失敗は観測へ渡す。
      this.report(error, 'connect');
      return;
    }

    try {
      await client.query('BEGIN');
      await client.query('SELECT set_config($1, $2, true)', ['app.current_org', organizationId]);
      await recordAuditEvent(client, input);
      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK').catch(() => undefined);
      // 監査書き込みの失敗で拒否処理を止めない。ただし黙って握りつぶさない。
      this.report(error, 'write');
    } finally {
      try {
        client.release();
      } catch (error) {
        // release の失敗で拒否を壊さない。接続が壊れている可能性は観測に残す。
        this.report(error, 'release');
      }
    }
  }

  /** 通知自体が投げても、拒否の結果を壊さない。 */
  private report(error: unknown, stage: DenialAuditFailureStage): void {
    if (!this.onError) return;
    try {
      this.onError(error, { stage });
    } catch {
      // 観測の失敗は観測できない。ここで外へ投げると、失うものが大きい。
    }
  }
}

/** 拒否記録を行わない実装。単体テストなど、DBを持たない文脈で使う。 */
export class NoopDenialRecorder implements DenialRecorder {
  async record(): Promise<void> {
    // 意図的に何もしない
  }
}
