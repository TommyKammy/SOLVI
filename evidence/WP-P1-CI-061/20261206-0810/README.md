# WP-P1-CI-061 検証記録 (20261206-0810)

## 目的

WP-P1-CI-032 が残した「未配線の検証」のうち、**カバレッジ**と**アクセシビリティ**を CI で実行し、
**E2E** は現状を実測して配線の可否を判断する。

## 環境

| 項目 | 値 |
|---|---|
| ホスト | macOS / Docker server arch = arm64(イメージは CI と同じ digest を `--platform=linux/amd64` で実行) |
| PostgreSQL | `postgres:16.6-alpine@sha256:1d04b9ba…`(使い捨て) |
| SeaweedFS | `chrislusf/seaweedfs:4.52@sha256:57877e32…`(使い捨て) |
| データ | `npm run db:seed` の合成データのみ |
| ブラウザ | Playwright chromium 151.0.7922.34(`PLAYWRIGHT_BROWSERS_PATH` を /tmp に向けて取得) |

## 実行結果

### カバレッジ

```text
$ npm run test:unit -- --coverage
Test Files  128 passed (128)
     Tests  5025 passed (5025)

 % Coverage report from v8
Statements   : 49.18% ( 7203/14644 )
Branches     : 51.85% ( 7844/15128 )
Functions    : 45.59% ( 1427/3130 )
Lines        : 49.57% ( 6481/13072 )
```

**閾値は設定していない**(目標値は製品判断のため §5 の範囲外)。

### アクセシビリティ(axe / WCAG 2.2 AA)

```text
$ A11Y_EMAIL=agent@acme.example.test A11Y_TICKET_ID=<seed の ticket> npm run check:a11y
OK   ログイン / ログイン(エラー表示) / ログイン(期限切れ) / 接続できません / 見つかりません
OK   Portalトップ / 起票フォーム(障害) / 起票フォーム(依頼) / 対応待ちの一覧(担当者)
OK   組織の選択 / 担当グループの管理 / 在籍者の管理 / 起票フォーム(エラー表示)
OK   担当者の作業画面 / 問い合わせ詳細(依頼者) / 統合の確認(相手未指定)

検査した画面: 16
OK: WCAG 2.2 AA の自動検査で違反はありません
```

### E2E の現状(実測)

| フロー | 結果 |
|---|---|
| `attachment_flow.mjs` | 6 OK の後タイムアウト(worker/ClamAV 依存) |
| `conversation_flow.mjs` | 35 OK / **12 NG** |
| `group_flow.mjs` | 23 OK / **4 NG** |
| `leaver_flow.mjs` | 46 OK / **10 NG** |
| `portal_flow.mjs` | 42 OK / **9 NG** |
| `relation_flow.mjs` | 27 OK / **5 NG** |
| `operations_overview_flow.mjs` / `requester_portal_flow.mjs` / `ticket_queue_flow.mjs` / `user_directory_flow.mjs` | `FAIL ... isolated UI`(各WPの evidence を書く形式) |
| `audit_export_flow.mjs` / `knowledge_search_flow.mjs` | 実行せず(docker/DB 依存) |
| `ui_state_flow.mjs` | 実行せず(`docker stop` で API を止める) |

**配線しない**。赤いジョブを CI に足すと全PRが止まるため、フローの修復を後続WPに分ける(§5)。

### 追加で判明したこと

`npm run build` の web(`next build`)が失敗する。

```text
Error: <Html> should not be imported outside of pages/_document.
Error occurred prerendering page "/500".
```

compose の web は `next dev` のため、本番ビルドは誰も通していない(これも「未配線」の一種)。
本WPの a11y ジョブは development 構成で動かし、本番ビルドの検証は別WPとする。

## ワークフローの検証

```text
$ ruby -ryaml -e "y=YAML.load_file('.github/workflows/ci.yml'); puts y['jobs'].keys.join(',')"
static,unit,database,a11y,supply-chain,architecture
```

## 変更ファイル

- `.github/workflows/ci.yml`(unit にカバレッジ、`a11y` ジョブを追加)
- `package.json` / `package-lock.json`(`@vitest/coverage-v8`)
- `vitest.config.ts`(カバレッジ収集)
- `docs/planning/06_WorkPackages/P1_Foundation/WP-P1-CI-061.md`
- `docs/planning/06_WorkPackages/06.0_WorkPackage_Register.md`
- `docs/planning/MANIFEST.md`
- `evidence/WP-P1-CI-061/20261206-0810/README.md`
## 追記: Codex レビュー対応(偽の緑を除去 / 2026-12-06)

### 指摘1: Web に `API_BASE_URL` が無く、エラー画面を検査していた

`apps/web/src/lib/api.ts` は `API_BASE_URL ?? "http://api:3001"`(compose のホスト名)を見る。
ホスト上で動く a11y ジョブではこの名前は解決できず、**画面はエラー表示になる**。
axe はそのエラー画面も「違反0」と判定するため、**偽の緑**になっていた。

対応:

- ジョブ env に `API_BASE_URL: http://127.0.0.1:3001` を追加。
- **描画できていること自体**を検査する手順を追加: ログイン Cookie で `/ops` を取得し、
  見出し(`対応待ち`)が本文に含まれることを要求する。

実測(API_BASE_URL あり):

```text
POST /auth/login → 200(cookie 取得)
GET /ops   → 200 / 43,920 bytes / 対応待ち を含む
GET /ops/groups → 200 / 46,643 bytes / 見出しあり
GET /ops/users  → 200 / 46,635 bytes / 見出しあり
npm run check:a11y → 16 画面 / violation 0(API_BASE_URL を設定した状態で再実行)
```

### 指摘2: チケットが無いときに詳細画面を黙って省く

**指摘は正しかった。** `npm run db:seed` は組織・利用者・グループ・SLA を作るが**チケットは作らない**。
CI の実測でも 0 行だった。

```text
$ psql "$DATABASE_ADMIN_URL" -Atc "SELECT id FROM ticket ORDER BY created_at LIMIT 1"
(空)  → ::error::検査用のチケットが合成データに無い / exit 1
```

ローカルで 11 行見えていたのは、**先に実行した E2E フローが作ったチケット**だった
(`通しテスト: ログインできない` 等)。seed の生成物と誤認していた。

対応: 検査の前に **API で1件作る**(`POST /tickets`、requester でログイン)。
作れなければジョブを落とす。作成した id を `$GITHUB_ENV` で次の手順へ渡す。

実測:

```text
POST /tickets → 201 / id=01a24882-…
npm run check:a11y(その id を A11Y_TICKET_ID に渡す)→ 16 画面 / violation 0
```
## 追記: Codex レビュー対応(2回目)

### 指摘1: 兼務があるためログインで組織を明示する

seed の利用者は Acme と Beta の両方に所属する。`organizationId` を省くと組織が決まらず、
`organizationId` が null のまま画面が空になることを実測で確認した。

```text
agent@acme.example.test / organizationId 省略 → login 200 / organizationId null
agent@acme.example.test / organizationId 指定 → login 200 / organizationId 00000000-…-0001
```

対応: 描画確認と検査用チケット作成のログインに `organizationId` を明示した。

### 指摘2: 管理画面を「権限の無い画面」として検査していた

seed の `agent` は org_admin ではないため、`/ops/users` は中身が出ず、`/ops/groups` も権限表示になる。
管理画面を本来の姿で検査するため、**描画確認と axe を org_admin で実行**するよう変更した。

```text
agent@acme.example.test     → /ops/users 中身なし / /ops/groups 中身あり(権限差)
org_admin@acme.example.test → /ops/users 中身あり / /ops/groups 中身あり
npm run check:a11y(org_admin + 実チケット)→ 16 画面 / violation 0
```
## 追記: Codex レビュー対応(3回目)

### 指摘: `/` を検査するとポータルではなく受信箱を見てしまう

`/` は `roles.inbox` を持つ利用者を `/inbox` へ 307 で送る。Playwright はリダイレクトを追うため、
「Portalトップ」として**受信箱**を検査していた(ポータルは一度も検査されていない)。

```text
org_admin  /  → 307 /inbox      /portal → 200
requester  /  → 307 /inbox      /portal → 200
```

対応: 検査対象を `/portal` に明示した(リダイレクトに依存せず、ポータルそのものを検査する)。
`npm run check:a11y` → 16 画面 / violation 0。
