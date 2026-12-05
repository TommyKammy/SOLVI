---
project: SOLVI
doc_id: "ADR-0031_Attachment_Integrity_and_Quarantine"
title: "添付は検疫したbytesだけを配信し、アップロードと配信を別の鍵に分ける"
category: "07_ADR"
type: "adr"
status: "accepted"
version: "0.2.0"
created: "2026-12-05"
updated: "2026-12-05"
owner: "Product Owner + Security Reviewer"
tags: ["adr", "attachment", "security"]
source_of_truth: true
implementation_status: "not-started"
---

# ADR-0031: 添付は検疫したbytesだけを配信し、アップロードと配信を別の鍵に分ける

## Status

**ACCEPTED**(2026-12-05 / Owner: Product Owner + Security Reviewer)

- Supersedes: なし
- Superseded by: なし
- 承認記録(2026-12-05): Product Owner が本ADRを承認した。**既存添付は配信停止(fail closed)でよい**との判断も同時に得た(§Migration Impact の「再計算できない行は failed」をそのまま適用する)。
- Related: [[ADR-0010_S3_Compatible_Attachments]] の決定(本体はObject Storage、署名付きURLで配信、スキャン完了まで配布しない)は変更しない。その決定を満たすための**実装方式**を追加する
- Related: [[ADR-0009_Append_Only_Audit]]、[[ADR-0018_Deployment_Baseline]]

## Context

添付は「アップロードされ、ウイルススキャンが clean になってからダウンロードURLを発行する」と設計されている(FR-TKT-005 / 脅威 T-15)。しかし現行実装は、**検査したbytesと配信するbytesが同じであることを保証していない**。

事実(2026-12-05 時点のコード):

1. アップロードは、DBにメタデータを作ったうえで **600秒有効の署名付きPUT URL** を返す(`services/api/src/modules/ticket/collaboration.service.ts`、`packages/shared/src/storage/object-storage.ts` の `MAX_SIGNED_URL_TTL_SECONDS = 600`)。
2. `ticket_attachment.checksum_sha256` は列と形式CHECKだけがあり、**どこからも書かれず、どこでも照合されない**(列はNULL許容。既存行はすべてNULL)。
3. ダウンロードは `scan_status = 'clean'` を条件に、**同じ storage_key** へ600秒有効の署名付きGET URLを発行する。
4. スキャナは内部経路でオブジェクトを取得して検査するが、検査後に同じ鍵へ再PUTされても検知できない。署名付きPUTの有効期間(600秒)とスキャン完了が重なれば、**clean と記録された後に中身だけを差し替えられる**。

結果として、次の攻撃が成立しうる。

- 無害なファイルをアップロードして clean を得る → 期限内に同じ鍵へマルウェアをPUTする → 利用者へ配信される。
- ダウンロード時点で、配信されるbytesが「検査済みのbytes」であることを誰も確かめていない。

ベースラインのセキュリティテストは 44/44 で緑だが、この性質を固定していない(2026-12-05 の WP-P1-CI-032 で実行確認)。**緑であることは、この欠陥が無いことを意味しない。**

## Decision

**アップロード(検疫)と配信を別の鍵に分け、配信するのは検査済みのbytesだけにする。**

1. **二段階の鍵**
   - アップロード先は `quarantine/<organization_id>/<attachment_id>/<nonce>`。クライアントが書き込めるのは検疫領域だけである。
   - スキャンが clean と判定したら、Worker が検疫オブジェクトをサーバ側で `delivery/<organization_id>/<attachment_id>` へ**コピー(または取得して書き込み)**し、以後の配信元を delivery 鍵に固定する。検疫オブジェクトはスキャン完了後に削除する。
   - **delivery 鍵に対する署名付きPUTは発行しない。** クライアントが配信対象を上書きする経路を残さない。
2. **検査の対象を明示する**
   - Worker は検疫オブジェクトをストリームで読みながら **SHA-256 を計算**し、`size_bytes` と実Object のサイズが一致することを確かめる。
   - 計算したハッシュを `ticket_attachment.checksum_sha256` に記録し、**そのハッシュのbytesを delivery 鍵へコピーした後にだけ** `scan_status = 'clean'` へ遷移させる。
   - サイズ不一致・読み出し失敗・ハッシュ未取得のいずれかは `failed`(配信しない)。`infected` は従来どおり。
3. **アップロードURLの制約**
   - 署名付きPUTの有効期間は **300秒以内**、`Content-Type` と `Content-Length` を署名対象に含める。
   - 鍵は添付IDごとに一度だけ使う(同じ鍵への再PUTを正常な操作として扱わない)。再アップロードは新しい添付IDとする。
4. **ダウンロード**
   - 署名付きGETは delivery 鍵にだけ発行し、`clean` かつ delivery への昇格が完了していることを条件にする。
   - 記録済みの `checksum_sha256` は「配信鍵の中身のハッシュ」である。将来の完全性検査(バックアップ検証・棚卸し)はこの値と比較する。
5. **既存データ**
   - 既存の `clean` かつ `checksum_sha256 IS NULL` の行は、一度だけハッシュを再計算して記録する移行ジョブを持つ。再計算できない行は **`failed` とし配信しない**(fail closed)。
   - 移行完了後に `checksum_sha256` を NOT NULL にする(`failed` を除く状態遷移と整合させる)。
6. **監査**
   - 昇格(`attachment.promoted`)、完全性失敗(`attachment.integrity_failed`)、検疫期限切れの削除を監査イベントとして記録する。イベント型の追加は 02.17 の更新を伴う(follow-up)。

## Consequences

### 得られるもの

- **配信されるbytes = 検査されたbytes** が構成として保証される。アプリのバグではなく、鍵の分離で担保する。
- 検査後の差し替え(同一鍵への再PUT)が不可能になる。
- サイズ・ハッシュの記録により、バックアップ復元後やストレージ移行後の完全性検査が可能になる。
- 「なぜ clean なのか」をハッシュで示せるため、監査の説明力が上がる。

### 受け入れるコスト

- ストレージ使用量が一時的に2倍になる(検疫+配信)。スキャン完了後に検疫を消す前提。
- スキャン処理にハッシュ計算とコピーが加わり、大きい添付(上限25MiB)で遅くなる。
- 既存添付のバックフィルが必要。再計算できない行は配信停止になる(利用者影響を事前に周知する必要がある)。
- スキャナがストレージへ書き込む権限を持つ(現在は読み取り中心)。権限範囲を最小化して別ロールにするか、API経由の昇格にするかを実装時に決める。

## Rejected Alternatives

- **署名付きPUTのTTLを短くするだけ** — 期限内の差し替えは防げず、「検査したbytesを配信した」ことを何も示せない。
- **アップロード時にクライアントが申告したchecksumを保存するだけ** — 申告値は改ざんできる。検査後の差し替えも防げない。
- **すべての添付にObject Lock(WORM)を適用** — 添付は削除・保持期限の対象であり、WORMの保持意味論が合わない。ローカルのSeaweedFSではObject Lockが無効([[ADR-0028_Local_Object_Storage_Replacement]])で、環境差が大きい。
- **ダウンロードのたびにAPIが中身を取得してハッシュを検証** — 署名付きURLで配信負荷を切り離す ADR-0010 の決定に反する。帯域と遅延も増える。

## Security Impact

- 脅威 [[02.14_Threat_Model]] の T-15(検査前配布)・T-16(推測不能なURLと短期限)の連鎖を、**構成で**閉じる。
- 認可は従来どおり要求ごとのAPI検証(RLS + 認可)で行う。URLにOrganization情報を含めない決定は維持する。
- 失敗時は配信しない(fail closed)。ハッシュ未取得・サイズ不一致は clean にしない。
- 検疫領域はクライアント書き込み可、配信領域はクライアント書き込み不可。**書き込み可能な鍵の集合を絞る**ことが本ADRの中心である。

## Operational Impact

- スキャナの処理時間とストレージ使用量が増える。メトリクス(`solvi.attachment.scans`)に昇格・完全性失敗の内訳を追加する。
- レース: スキャン完了と検疫削除の間で失敗した場合、検疫オブジェクトが孤児になる。週次の棚卸し(ADR-0010 の整合性回復)対象に加える。
- Runbook に「完全性失敗時の調査」と「検疫の孤児回収」を追記する必要がある。

## Migration Impact

- `checksum_sha256` は既存行がNULL。移行ジョブで再計算し、再計算不能行は `failed` へ遷移させる。`NOT NULL` 化は移行後に別Migrationで行う。
- スキーマの列追加は想定しない(既存の列を使う)。インデックスの追加は実装WPで判断する。

## Follow-up

- 承認後、実装WPを起票する(スキーマ/Migration、スキャナのハッシュと昇格、アップロードURL制約、ダウンロード条件、バックフィル、監査イベント)。
- [[02.17_Audit_Event_Catalog]] に `attachment.promoted` / `attachment.integrity_failed` を追加する。
- [[02.14_Threat_Model]] の T-15/T-16 の記述を、本ADRの構成に合わせて更新する。
- 再判断条件: 移送コストが実測で無視できない場合(例: 25MiB添付の昇格がスキャンSLOを超える)、または本番S3の機能(Object Lock・チェックサム検証)で同等の保証をより安く得られる場合。
