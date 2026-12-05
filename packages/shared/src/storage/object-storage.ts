import { randomBytes, createHmac, createHash } from 'node:crypto';

/**
 * Object Storage への署名付きURL発行(ADR-0010 / 02.18 §4)。
 *
 * 署名付きURLは、発行後に無効化する手段がない。
 * したがって守るべきは「発行時に必ず認可すること」と「短く保つこと」の2点。
 *
 * - 有効期限は10分以内(上限を実装で強制する。呼び出し側が長くできない)
 * - 単一オブジェクト限定(プレフィックスやワイルドカードの署名を作らない)
 * - キーに organization や ticket を推測させる情報を含めない(脅威 T-16)
 */

/** 02.18 §4 の上限。これを超える指定は実装側で切り詰める。 */
export const MAX_SIGNED_URL_TTL_SECONDS = 600;

/**
 * アップロード用の上限(ADR-0031)。ダウンロードより短くする。
 *
 * 署名付きPUTは「一度だけ、すぐ使う」ためのものであり、長い有効期間に意味が無い。
 * 期限内の差し替えを減らすため、発行側で 300 秒に切り詰める。
 */
export const MAX_SIGNED_PUT_TTL_SECONDS = 300;

export interface SignedUrl {
  url: string;
  expiresAt: Date;
  /** 実際に適用された有効期間(秒)。要求値が上限を超えた場合は切り詰められる。 */
  ttlSeconds: number;
}

export interface ObjectStorageConfig {
  /** サーバ自身が使う接続先。コンテナ内では `http://minio:9000` のような内部名になる。 */
  endpoint: string;
  /**
   * ブラウザへ渡す署名付きURLの接続先。省略時は `endpoint` を使う。
   *
   * **これを分ける必要がある。** サーバはコンテナ内部の名前で到達するが、
   * ブラウザはその名前を解決できない。本番でも同じで、アプリはVPC内の
   * エンドポイントを、ブラウザは公開URLを使うことが多い。
   *
   * SigV4 はホスト名を署名対象に含むため、**渡す相手が使うホストで署名する**
   * 必要がある。内部名で署名したURLをブラウザへ渡すと、名前解決に成功しても
   * 署名が合わない。
   */
  publicEndpoint?: string;
  bucket: string;
  accessKey: string;
  secretKey: string;
  region: string;
}

/**
 * 検疫鍵を生成する(ADR-0031)。
 *
 * **クライアントが書き込める唯一の鍵**である。組織・チケット・ファイル名を
 * 含めない — キーが推測できると、署名の仕組みとは無関係に「存在の確認」が
 * できてしまい、添付の有無から業務内容が漏れる(脅威 T-16)。
 *
 * 添付IDはUUIDで推測できず、nonce は鍵の再利用を防ぐ。
 */
export function generateQuarantineKey(attachmentId: string): string {
  return `quarantine/${attachmentId}/${randomBytes(16).toString('hex')}`;
}

/**
 * 配信鍵を生成する(ADR-0031)。
 *
 * 昇格後にだけサーバが書き込む。クライアントはこの鍵を知らないし、
 * この鍵への署名付きPUTは発行しない。
 */
export function generateDeliveryKey(attachmentId: string): string {
  return `delivery/${attachmentId}`;
}

export interface ObjectStorage {
  presignGet(key: string, ttlSeconds: number, downloadFileName: string): SignedUrl;
  /**
   * アップロード用の署名付きURL。**Content-Type と Content-Length を署名対象に含める。**
   * これにより、URLを受け取ったクライアントは申告したサイズ・種類でしか PUT できない。
   */
  presignPut(
    key: string,
    ttlSeconds: number,
    contentType: string,
    contentLength: number,
  ): SignedUrl;
  /** サーバからの直接書き込み。監査アンカーの外部保存に使う (WP-P1-AUD-019)。 */
  putObject(key: string, body: Buffer, contentType: string): Promise<void>;
  /**
   * オブジェクトの実体をサーバ側で取得する。
   *
   * **利用者への配布には使わない。** 配布は署名付きURLで行い、
   * アプリを経由させない(大きなファイルでプロセスが詰まる)。
   * これはウイルススキャンのように**サーバ自身が中身を見る必要がある**場合に限る。
   */
  getObject(key: string): Promise<Buffer>;
  /**
   * オブジェクトの物理削除。
   *
   * **論理削除では足りない場面がある。** 誤って他人の情報が写った画像を
   * 添付した場合、メタデータを隠すだけでは実体が残り、署名を作れる者には
   * 依然として読める。実体を消して初めて「取り消した」と言える。
   */
  deleteObject(key: string): Promise<void>;
}

/**
 * オブジェクトストレージ。
 *
 * `packages/shared` に置いているのは、**API と Worker の双方が必要とする**ため。
 * API は署名付きURLを発行し、Worker はウイルススキャンのために実体を読む。
 * どちらかのサービスに置くと、もう一方がそれを import することになり、
 * サービス間の依存が生まれる(`check_architecture.mjs` が禁止している)。
 *
 * S3互換の署名付きURL(SigV4)。
 *
 * ローカルは MinIO、本番は S3(ADR-0018)。同一の実装で両方を扱う。
 */
export class S3CompatibleStorage implements ObjectStorage {
  constructor(private readonly config: ObjectStorageConfig) {}

  /** ブラウザへ渡すURLの接続先。 */
  private get publicEndpoint(): string {
    return this.config.publicEndpoint ?? this.config.endpoint;
  }

  presignGet(key: string, ttlSeconds: number, downloadFileName: string): SignedUrl {
    // ブラウザでの実行を避けるため、常に添付としてダウンロードさせる。
    // HTMLやSVGがインライン表示されると、同一オリジンでのスクリプト実行につながる。
    const disposition = `attachment; filename*=UTF-8''${encodeURIComponent(downloadFileName)}`;
    return this.presign('GET', key, ttlSeconds, {
      'response-content-disposition': disposition,
      'response-content-type': 'application/octet-stream',
    });
  }

  presignPut(
    key: string,
    ttlSeconds: number,
    contentType: string,
    contentLength: number,
  ): SignedUrl {
    // ヘッダーを署名対象に含める。**URLだけを受け取ったクライアントは、
    // 申告したサイズ・種類でしか PUT できない**(ADR-0031)。
    return this.presign('PUT', key, ttlSeconds, {}, { contentType, contentLength });
  }

  /**
   * サーバ側での実体取得。ウイルススキャンのみに使う。
   *
   * 自分で署名付きURLを作って自分で取りに行く。専用の資格情報経路を増やさず、
   * 署名の実装も1つに保つ。TTLは短く取る — このURLは外へ出さないため、
   * 長い有効期間に意味が無い。
   */
  async getObject(key: string): Promise<Buffer> {
    // **サーバ自身の接続先で署名する。** ブラウザ向けの公開エンドポイントは
    // サーバから到達できないことがある(逆も同じ)。
    const signed = this.presign('GET', key, 60, {}, undefined, this.config.endpoint);
    const response = await fetch(signed.url);
    if (!response.ok) {
      throw new Error(`オブジェクトを取得できません: ${response.status}`);
    }
    return Buffer.from(await response.arrayBuffer());
  }

  /**
   * サーバからの直接書き込み (WP-P1-AUD-019)。
   *
   * 署名付きURLを使わない。**渡す相手が居ない**からである。
   * 書くのはサーバ自身であり、URLを他人へ配る必要が無い。
   *
   * 監査アンカーの外部保存に使う。添付のアップロードは
   * ブラウザが直接 PUT するため `presignPut` のままである
   * (本文がサーバを経由しないほうが、漏れる経路が少ない)。
   */
  async putObject(key: string, body: Buffer, contentType: string): Promise<void> {
    const signed = this.presign(
      'PUT',
      key,
      60,
      {},
      { contentType, contentLength: body.length },
      this.config.endpoint,
    );
    const response = await fetch(signed.url, {
      method: 'PUT',
      headers: { 'content-type': contentType },
      body: new Uint8Array(body),
    });
    if (!response.ok) {
      throw new Error(`オブジェクトを保存できません: ${response.status}`);
    }
  }

  /**
   * RFC 3986 に従ったURIエンコード。
   *
   * **`encodeURIComponent` をそのまま使ってはいけない。**
   * `! ' ( ) *` を変換しないため、SigV4 が要求する正規化と食い違う。
   *
   * この違いは普段は現れない。オブジェクトキーは16進文字列で、
   * PUT の追加パラメータは `Content-Type` だけだからである。
   * 現れるのはダウンロードのときで、`Content-Disposition` に
   * `filename*=UTF-8''<name>` が入る — ここに `*` と `'` が含まれる。
   *
   * 結果として **PUT は通るが GET だけが 403 になる**という、
   * 気付きにくい壊れ方をしていた(WP-P2-SCAN-011 で発見)。
   */
  private static uriEncode(value: string): string {
    return encodeURIComponent(value).replace(
      /[!'()*]/g,
      (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`,
    );
  }

  /**
   * オブジェクトの物理削除。
   *
   * **既に存在しない場合も成功として扱う。** 削除は繰り返し呼ばれうる
   * (再試行、二重クリック)。「無いものを消せない」で失敗すると、
   * メタデータだけ削除済みで実体が残る、という中途半端な状態を招く。
   */
  async deleteObject(key: string): Promise<void> {
    const signed = this.presign('DELETE', key, 60, {}, undefined, this.config.endpoint);
    const response = await fetch(signed.url, { method: 'DELETE' });
    // 204 = 削除成功、404 = 既に無い。どちらも目的は達している。
    if (!response.ok && response.status !== 404) {
      throw new Error(`オブジェクトを削除できません: ${response.status}`);
    }
  }

  private presign(
    method: 'GET' | 'PUT' | 'DELETE',
    key: string,
    requestedTtl: number,
    extraQuery: Record<string, string>,
    /** PUT のときだけ、Content-Type と Content-Length を署名対象に含める。 */
    signedContent?: { contentType: string; contentLength: number },
    /** 署名対象のホスト。省略時はブラウザ向けの公開エンドポイント。 */
    endpointOverride?: string,
  ): SignedUrl {
    // 呼び出し側が上限を超える値を渡しても、ここで切り詰める。
    // 「設定ミスで長い署名が出回る」経路を残さない。
    const cap = method === 'PUT' ? MAX_SIGNED_PUT_TTL_SECONDS : MAX_SIGNED_URL_TTL_SECONDS;
    const ttlSeconds = Math.min(Math.max(1, Math.floor(requestedTtl)), cap);

    const now = new Date();
    const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
    const dateStamp = amzDate.slice(0, 8);
    const credentialScope = `${dateStamp}/${this.config.region}/s3/aws4_request`;

    const endpoint = endpointOverride ?? this.publicEndpoint;
    const host = new URL(endpoint).host;
    const canonicalUri = `/${this.config.bucket}/${key
      .split('/')
      .map((segment) => S3CompatibleStorage.uriEncode(segment))
      .join('/')}`;

    // 署名対象ヘッダー。PUT では Content-Type と Content-Length を加える。
    const headerEntries: [string, string][] = [['host', host]];
    if (signedContent) {
      headerEntries.push(['content-length', String(signedContent.contentLength)]);
      headerEntries.push(['content-type', signedContent.contentType]);
    }
    headerEntries.sort(([a], [b]) => a.localeCompare(b));
    const signedHeaders = headerEntries.map(([name]) => name).join(';');
    const canonicalHeaders = headerEntries.map(([name, value]) => `${name}:${value}\n`).join('');

    const query: Record<string, string> = {
      'X-Amz-Algorithm': 'AWS4-HMAC-SHA256',
      'X-Amz-Credential': `${this.config.accessKey}/${credentialScope}`,
      'X-Amz-Date': amzDate,
      'X-Amz-Expires': String(ttlSeconds),
      'X-Amz-SignedHeaders': signedHeaders,
      ...extraQuery,
    };

    const canonicalQuery = Object.keys(query)
      .sort()
      .map((k) => `${S3CompatibleStorage.uriEncode(k)}=${S3CompatibleStorage.uriEncode(query[k]!)}`)
      .join('&');

    const canonicalRequest = [
      method,
      canonicalUri,
      canonicalQuery,
      canonicalHeaders,
      signedHeaders,
      'UNSIGNED-PAYLOAD',
    ].join('\n');

    const stringToSign = [
      'AWS4-HMAC-SHA256',
      amzDate,
      credentialScope,
      sha256Hex(canonicalRequest),
    ].join('\n');

    // SigV4 の署名鍵は日付→リージョン→サービス→終端の順に導出する
    const kDate = createHmac('sha256', `AWS4${this.config.secretKey}`).update(dateStamp).digest();
    const kRegion = createHmac('sha256', kDate).update(this.config.region).digest();
    const kService = createHmac('sha256', kRegion).update('s3').digest();
    const kSigning = createHmac('sha256', kService).update('aws4_request').digest();

    const signature = createHmac('sha256', kSigning).update(stringToSign).digest('hex');

    return {
      url: `${endpoint}${canonicalUri}?${canonicalQuery}&X-Amz-Signature=${signature}`,
      expiresAt: new Date(now.getTime() + ttlSeconds * 1000),
      ttlSeconds,
    };
  }
}

function sha256Hex(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}
