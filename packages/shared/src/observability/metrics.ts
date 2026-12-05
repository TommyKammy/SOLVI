import { metrics, type Counter, type Histogram, type ObservableGauge } from '@opentelemetry/api';

/**
 * メトリクス(NFR-OPS-001 / NFR-PERF-001 / 02.13)。
 *
 * 何を測るかの方針: **SLOの判定に使えるものだけを定義する。**
 * 「あると便利そう」で増やすと、どれを見て判断するのかが曖昧になり、
 * 結果としてどれも見られなくなる。
 *
 * 属性(ラベル)にはカーディナリティの低い値だけを入れる。
 * ticket_id や user_id を入れると時系列が無限に増え、監視基盤を壊す。
 * 個別の追跡はトレースと監査イベントの役割。
 */

const meter = () => metrics.getMeter('solvi');

let instruments: Instruments | undefined;

interface Instruments {
  httpRequests: Counter;
  httpDuration: Histogram;
  outboxLag: Histogram;
  domainEvents: Counter;
  authzDenials: Counter;
  attachmentScans: Counter;
  auditAnchors: Counter;
  denialAuditFailures: Counter;
  poolAcquireDuration: Histogram;
}

function getInstruments(): Instruments {
  if (instruments) return instruments;
  const m = meter();
  instruments = {
    httpRequests: m.createCounter('solvi.http.requests', {
      description: 'HTTPリクエスト数',
    }),
    httpDuration: m.createHistogram('solvi.http.duration', {
      description: 'HTTPリクエストの処理時間',
      unit: 'ms',
    }),
    outboxLag: m.createHistogram('solvi.outbox.lag', {
      description: 'Outboxイベントの発行から処理開始までの遅延(NFR-PERF-003)',
      unit: 's',
    }),
    domainEvents: m.createCounter('solvi.domain.events', {
      description: '業務イベントの発生数(チケット作成・遷移など)',
    }),
    authzDenials: m.createCounter('solvi.authz.denials', {
      description: '認可拒否の発生数。急増は攻撃または権限設定の誤りを示す',
    }),
    attachmentScans: m.createCounter('solvi.attachment.scans', {
      description:
        '添付のスキャン結果。deferred の継続はスキャナ障害を示し、添付が開けない状態になる',
    }),
    auditAnchors: m.createCounter('solvi.audit.anchors', {
      description: '監査アンカーの照合結果。**増えないこと自体が異常**(バッチが動いていない)',
    }),
    denialAuditFailures: m.createCounter('solvi.audit.denial_write_failures', {
      description:
        '拒否監査の書き込み失敗数。**増えている間は拒否の記録が欠けている**(WP-P1-AUD-030)',
    }),
    poolAcquireDuration: m.createHistogram('solvi.db.pool.acquire.duration', {
      description: 'APIのDB接続取得時間。接続確立とプール待機を含む',
      unit: 'ms',
    }),
  };
  for (const key of ['total', 'idle', 'waiting'] as const) {
    m.createObservableGauge(`solvi.db.pool.connections.${key}`, {
      description: `APIプロセス内DBプールの${key}数`,
    }).addCallback((result) => {
      let value = 0;
      for (const collect of poolCollectors) value += collect()[key];
      result.observe(value);
    });
  }
  return instruments;
}

export interface DatabasePoolSnapshot {
  total: number;
  idle: number;
  waiting: number;
}

// 同一プロセスに複数poolがあっても、IDや接続先をラベルにせず合算する。
const poolCollectors = new Set<() => DatabasePoolSnapshot>();

/** scrape時だけ取得する。返された解除関数をpool終了時に呼び、参照を残さない。 */
export function registerDatabasePoolMetrics(collect: () => DatabasePoolSnapshot): () => void {
  getInstruments();
  poolCollectors.add(collect);
  return () => {
    poolCollectors.delete(collect);
  };
}

/** 失敗理由・SQL・資格情報は記録しない。取得失敗も時間分布へ含める。 */
export function recordDatabasePoolAcquisition(
  outcome: 'success' | 'failure',
  durationMs: number,
): void {
  getInstruments().poolAcquireDuration.record(durationMs, { outcome });
}

/**
 * SLOの分母に入れないルート。
 *
 * ヘルスチェックは高頻度で、かつ常に速く常に成功する。SLOの系列に混ぜると
 * **可用性を水増しし、レイテンシのp95を薄める**。利用者が1件も成功していなくても、
 * ヘルスチェックが毎秒通っていれば可用性99.9%と表示されてしまう。
 *
 * 「クエリ側でフィルタすればよい」ではなく記録側で落とすのは、
 * 新しいダッシュボードやアラートを書く人がフィルタを忘れた時点で
 * 数字が静かに嘘になるため。除外を1か所に閉じる。
 *
 * ヘルスチェック自体の失敗は Prometheus の `up` とコンテナの healthcheck で見る。
 */
const SLO_EXCLUDED_ROUTES: ReadonlySet<string> = new Set(['/healthz', '/readyz', '/metrics']);

/**
 * HTTPリクエストの記録。
 * @param route ルートパターン(`/tickets/:id`)。実IDを含む生パスを渡さないこと。
 */
export function recordHttpRequest(params: {
  method: string;
  route: string;
  statusCode: number;
  durationMs: number;
}): void {
  if (SLO_EXCLUDED_ROUTES.has(params.route)) return;

  const attributes = {
    'http.method': params.method,
    'http.route': params.route,
    // ステータスコードそのものではなく階級で持つ。
    // 個別コードは時系列を増やすわりに、判断は 2xx/4xx/5xx の別で足りる。
    'http.status_class': `${Math.floor(params.statusCode / 100)}xx`,
  };
  const i = getInstruments();
  i.httpRequests.add(1, attributes);
  i.httpDuration.record(params.durationMs, attributes);
}

/** Outboxの配送遅延。滞留の検知に使う(NFR-PERF-003: p95 30秒)。 */
export function recordOutboxLag(eventType: string, lagSeconds: number): void {
  getInstruments().outboxLag.record(lagSeconds, { 'event.type': eventType });
}

/** 業務イベント。ticket.created / ticket.transitioned など。 */
export function recordDomainEvent(eventType: string, outcome: 'success' | 'failure'): void {
  getInstruments().domainEvents.add(1, { 'event.type': eventType, outcome });
}

/**
 * スキャナが読み込んでいる定義の古さ(秒)。
 *
 * **ディスク上のファイル日時ではなく、スキャナが報告する値を使う。**
 * freshclam が新しい定義を落としても clamd が読み直さなければ、
 * ファイルは新しいのに**古い定義のまま動き続ける**。
 * そのとき `clamdcheck.sh` も SelfCheck も「OK」と言う。
 *
 * 古い定義で動いていても、スキャンは成功し `clean` が返る。
 * **検知できていないことは検知できない** — だからこの値を外から見る。
 */
let signatureAgeSeconds: number | undefined;

export function recordScannerSignatureAge(builtAt: Date, now = new Date()): void {
  signatureAgeSeconds = Math.max(0, (now.getTime() - builtAt.getTime()) / 1000);
  ensureSignatureAgeGauge();
}

let signatureGaugeRegistered = false;

function ensureSignatureAgeGauge(): void {
  if (signatureGaugeRegistered) return;
  signatureGaugeRegistered = true;
  meter()
    .createObservableGauge('solvi.scanner.signature_age', {
      description: 'スキャナが読み込んでいるウイルス定義の古さ。古いまま動いても検知はできない',
      unit: 's',
    })
    .addCallback((result) => {
      if (signatureAgeSeconds !== undefined) result.observe(signatureAgeSeconds);
    });
}

/** テスト用。観測値を初期化する。 */
export function resetScannerSignatureAge(): void {
  signatureAgeSeconds = undefined;
}

/**
 * 添付のスキャン結果 (WP-P2-SCAN-011)。
 *
 * `deferred` が積み上がるのはスキャナ障害の兆候である。
 * **画面は正常に見えるが、添付が誰も開けない状態になる。**
 * 利用者からは「ファイルが壊れている」としか見えず、発見が遅れる。
 */
export function recordAttachmentScan(outcome: 'clean' | 'infected' | 'deferred' | 'failed'): void {
  getInstruments().attachmentScans.add(1, { outcome });
}

/**
 * 監査アンカーの照合結果 (ADR-0009)。
 *
 * `mismatch` は監査イベントが事後に改変されたことを意味する。
 * ただし**より起きやすい故障は「一度も記録されない」ほうである** —
 * アンカー処理は平時に何も出力しないため、止まっていても誰も気付かない。
 * カウンタが増え続けていることを監視側で確かめる。
 */
export function recordAuditAnchor(outcome: 'match' | 'mismatch'): void {
  getInstruments().auditAnchors.add(1, { outcome });
}

/**
 * 拒否監査の書き込み失敗 (WP-P1-AUD-030 / OBS-02)。
 *
 * 拒否そのものは利用者に返っているので、画面は正常に見える。
 * **記録が欠けていることだけが、どこにも現れない。**
 * stage は 'connect' | 'write' | 'release'(どこで落ちたか)。
 */
export function recordDenialAuditFailure(stage: 'connect' | 'write' | 'release'): void {
  getInstruments().denialAuditFailures.add(1, { stage });
}

/**
 * 認可拒否。急増は攻撃または権限設定の誤りを示す。
 * 誰が拒否されたかは属性に入れない(カーディナリティと個人情報の両方の理由)。
 */
export function recordAuthzDenial(rule: string): void {
  getInstruments().authzDenials.add(1, { rule });
}

/**
 * ゲージの登録。値の取得は監視側からの問い合わせ時に実行される。
 * @param collect 現在値を返す関数。DBへの問い合わせを含む場合は軽量に保つこと。
 */
export function registerGauge(
  name: string,
  description: string,
  collect: () => Promise<number>,
): ObservableGauge {
  const gauge = meter().createObservableGauge(name, { description });
  gauge.addCallback(async (result) => {
    try {
      result.observe(await collect());
    } catch {
      // 監視の失敗でアプリを止めない。値が欠けることは監視側で検知できる。
    }
  });
  return gauge;
}
