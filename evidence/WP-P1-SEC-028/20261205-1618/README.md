# WP-P1-SEC-028 Evidence — 監査者ロールの組織可視集合を一覧と詳細で一致させる

| 項目 | 値 |
|---|---|
| 実施日時 | 2026-12-05T16:18:33+09:00 (Asia/Tokyo) |
| ブランチ | `wp/WP-P1-SEC-028` |
| HEAD | `f8497cf` (File the first Fit & Gap remediation batch as two approved work packages) |
| 作業ディレクトリ | `/Users/jp.infra/Dev/SOLVI/.claude/worktrees/wp-sec-028` |
| Migration | **なし**(コードのみ。DB/RLSは変更しない) |
| DB依存テスト | **未実行**(PostgreSQL を起動できない。§7 と §12 の Done 判定はリード/検証ゲートで行う) |

## 1. 実装概要

- チケットの閲覧ロールと所有者可否を `services/api/src/modules/ticket/ticket-visibility-policy.ts` の
  `TICKET_READ_POLICY` **1か所**で定義した。
- 値は詳細側(旧 `READ_POLICY`)に合わせた fail closed:
  `organizationWide = ['agent', 'org_admin', 'auditor', 'platform_admin']`, `allowOwner = true`。
  `platform_auditor` は**含めない**。
- `ticket-query.ts` の `ORGANIZATION_WIDE_ROLES` は自前配列をやめ、共有定義の参照にした。
  一覧で `platform_auditor` が組織全件を見られないのは意図である旨をコメントに明記した。
- `ticket.service.ts` / `collaboration.service.ts` / `relation.service.ts` の写しを削除し、共有定義を参照。
  遷移(`TRANSITION_POLICY`)は変更していない。
- 単体テストで **RoleCode 全値**について「一覧の可視ロール集合 = 詳細の可視ロール集合」を固定した
  (`tests/unit/ticket-visibility-policy.test.ts`、DB不要)。
- セキュリティテストで `platform_auditor` の一覧(0件/自分のみ)と詳細 404 を固定し、
  `auditor` / `agent` / `org_admin` / `platform_admin` の既存の可視範囲が変わらないことを固定した。

## 2. 変更ファイル

| ファイル | WP §4 | 内容 |
|---|---|---|
| `services/api/src/modules/ticket/ticket-visibility-policy.ts` | 内(新規) | 唯一の閲覧ポリシー定義 |
| `services/api/src/modules/ticket/ticket-query.ts` | 内 | 自前配列を削除し共有定義を参照 |
| `services/api/src/modules/ticket/ticket.service.ts` | 内 | `READ_POLICY` を削除し共有定義を参照 |
| `services/api/src/modules/ticket/collaboration.service.ts` | 内 | `TICKET_READ_POLICY` の写しを削除 |
| `services/api/src/modules/ticket/relation.service.ts` | 内 | `READ_POLICY` の写しを削除 |
| `tests/unit/ticket-visibility-policy.test.ts` | 内(新規) | 一覧=詳細を RoleCode 全値で表明 |
| `tests/security/ticket-list.test.ts` | 内 | platform_auditor の一覧と他ロール不変を追加 |
| `tests/security/ticket-routes.test.ts` | 内 | platform_auditor の一覧/詳細404を追加 |
| `docs/planning/00_Index/00.6_Decision_Register.md` | 内 | DEC-010 を追加 |
| `tests/unit/ticket-search-state-prefix.test.ts` | **外** | 旧可視前提(platform_auditor=組織全体)を新挙動へ更新 |
| `tests/unit/ticket-search-workload.test.ts` | **外** | 同上 |
| `evidence/WP-P1-SEC-028/20261205-1618/README.md` | 内 | 本ファイル |

§4外の2ファイルは、旧来の「platform_auditor が組織全体を見られる」という**不整合な前提を固定していた**
単体テストである。落ちるテストを残さないため、skip・削除ではなく新挙動の表明へ更新した(リード承認事項)。

## 3. `platform_auditor` 棚卸し

`grep -rn "platform_auditor" services/api/src` の全15出現(2026-12-05 16:18 時点)を列挙する。
「一覧/単体で可視集合が一致するか」は、チケットの一覧経路と単体経路の可視判定の比較を指す。

| # | 出現箇所 | 内容 | 一覧/単体で可視集合が一致するか | 判定 | 根拠 |
|---|---|---|---|---|---|
| 1 | `common/authz/authz.ts:14` | `RoleCode` 型の定義 | 型定義であり可視集合を決めない | 対象外 | authz.ts:12-20 |
| 2 | `common/authz/authz.ts:132` | `assertCanSwitchOrganization` が platform_auditor に組織切替を許可 | 切替の可否。切替後のチケット一覧・詳細は同じ共有ポリシーで判定される | 対象外(一致) | authz.ts:130-137 |
| 3 | `modules/audit/audit-export.service.ts:27` | 書き出し範囲の説明コメント | 監査書き出し。チケットの一覧/単体ではない | 対象外 | audit-export.service.ts:23-31 |
| 4 | `modules/audit/audit-export.service.ts:115` | AUD-002 のコメント | 同上 | 対象外 | audit-export.service.ts:115-116 |
| 5 | `modules/audit/audit-export.service.ts:116` | `requireRole(ctx, 'auditor', 'platform_auditor')` | 監査書き出しの単一入口。一覧/単体のペアが無い | 対象外 | audit-export.service.ts:111-116 |
| 6 | `modules/audit/audit-export.service.ts:124` | `platformWide` 判定(組織横断書き出し) | 同上 | 対象外 | audit-export.service.ts:124-170 |
| 7 | `modules/audit/audit-events.routes.ts:37` | 表示用 `roles` Set(roleBefore/roleAfter の妥当性検証) | 表示項目の検証。可視集合を決めない | 対象外 | audit-events.routes.ts:30-39, 156-163 |
| 8 | `modules/audit/audit-events.routes.ts:120` | 監査イベント一覧の `requireRole('auditor','platform_auditor')` | 監査イベントの一覧のみ。チケットの一覧/単体ではない | 対象外 | audit-events.routes.ts:114-121 |
| 9 | `modules/ticket/ticket.service.ts:140` | `TRANSITION_POLICY` の説明コメント | 遷移の可否。閲覧の可視集合ではない | 対象外 | ticket.service.ts:142-145 |
| 10 | `modules/ticket/ticket-visibility-policy.ts:10` | 旧不整合の説明コメント | 共有定義の説明 | 対象外 | 同ファイル:4-26 |
| 11 | `modules/ticket/ticket-visibility-policy.ts:11` | 同上 | 同上 | 対象外 | 同ファイル:4-26 |
| 12 | `modules/ticket/ticket-visibility-policy.ts:17` | platform_auditor を除外する理由コメント | 共有定義の説明 | 対象外 | 同ファイル:15-25 |
| 13 | `modules/ticket/ticket-query.ts:21` | 旧不整合の説明コメント | 一覧側の説明 | 対象外 | ticket-query.ts:15-26 |
| 14 | `modules/ticket/ticket-query.ts:23` | 一覧から外す意図のコメント | 同上(定義は共有側) | 対象外 | ticket-query.ts:15-26 |
| 15 | `modules/ticket/collaboration.service.ts:66` | `INTERNAL_VISIBLE_ROLES` に platform_auditor を含む(内部メモ/内部添付の可視性) | チケット本体の可視集合ではない。本体は `assertTicketAccess` が共有定義で判定するため、platform_auditor は所有者以外のチケットへ到達できない(404) | 対象外 | collaboration.service.ts:61-66, 127-144 |

### 3.1 チケット経路の可視判定(補足)

| 経路 | 一覧/単体 | 判定に使う定義 | platform_auditor の扱い | 判定 | 根拠 |
|---|---|---|---|---|---|
| チケット一覧 `GET /tickets` | 一覧 | `TICKET_READ_POLICY` | `scope: 'own'`。組織全件を返さない | 一致 | ticket-query.ts:26, 175, 466-467 / ticket.service.ts:930-962 |
| チケット詳細 `GET /tickets/:id` | 単体 | `TICKET_READ_POLICY` | 所有者以外は 404(403にしない) | 一致 | ticket.service.ts:362-378 |
| コメント・添付(一覧/取得/作成/削除) | 一覧/単体 | `assertTicketAccess` → `TICKET_READ_POLICY` | チケット本体と同じ(所有者以外は 404) | 一致 | collaboration.service.ts:127-144 |
| 関連付け・Merge(`loadBoth`/`listRelations`) | 一覧/単体 | `TICKET_READ_POLICY` | 両側のチケットが読めなければ 404 | 一致 | relation.service.ts:80-110, 259-275 |
| 状態遷移・割当・再評価 | 操作 | `TRANSITION_POLICY` / `requireRole` | 可視判定ではない(403/404)。変更しない | 対象外 | ticket.service.ts:142-145, 441-442, 861-862 |
| 監査イベント一覧・監査書き出し | 一覧/書き出し | `requireRole('auditor','platform_auditor')` | 監査機能として引き続き可 | 対象外 | audit-events.routes.ts:120 / audit-export.service.ts:116 |

所見: チケットの一覧・単体(詳細/コメント/関連)はすべて同じ `TICKET_READ_POLICY` を参照するようになり、
platform_auditor の可視集合は「自分の起票のみ」で一致する。監査機能(イベント閲覧・書き出し)は
チケットの可視集合とは別の権限であり、本WPでは変更していない。

## 4. 実行コマンドと結果

| コマンド | 終了コード | 結果 |
|---|---|---|
| `npx vitest run tests/unit/ticket-visibility-policy.test.ts` | 0 | **26 tests passed** |
| `npx vitest run tests/unit` | 1 | 123ファイル passed / 1 failed。4944 passed / 26 skipped / **1 failed**。詳細は §6 |
| `npx eslint services/api/src/modules/ticket/ticket-visibility-policy.ts services/api/src/modules/ticket/ticket-query.ts services/api/src/modules/ticket/ticket.service.ts services/api/src/modules/ticket/collaboration.service.ts services/api/src/modules/ticket/relation.service.ts tests/unit/ticket-visibility-policy.test.ts tests/security/ticket-list.test.ts tests/security/ticket-routes.test.ts` | 0 | 警告・エラーなし |
| `npx eslint tests/unit/ticket-search-state-prefix.test.ts tests/unit/ticket-search-workload.test.ts tests/unit/ticket-visibility-policy.test.ts` | 0 | 警告・エラーなし(§4外ファイルの追加確認) |
| `npm run lint`(リポジトリ全体) | 1 | **既存の失敗**。46 errors はすべて `evidence/WP-P3-KNWUI-061/prototype/*.js`(本WP未変更・ブラウザ用グローバルの no-undef)。本WPの変更ファイルは上の個別 eslint で 0 |
| `npm run typecheck` | 0 | 全workspace成功 |
| `npm run check:architecture` | 0 | 287ファイル / 6ルール、禁止依存なし |
| `grep -rn "'agent', 'org_admin', 'auditor', 'platform_admin'" services/api/src` | 0 | チケット側の定義は `ticket-visibility-policy.ts:29` の1件のみ。他のヒットは資産ドメイン(`assets.routes.ts:115`)で、チケットではない |
| `npm run test:security -- tests/security/ticket-list.test.ts tests/security/ticket-routes.test.ts` | **未実行** | PostgreSQL を起動できないため。**Done にしない** |

`grep -rn "platform_auditor" services/api/src` の結果は §3 のとおり(15件)。

## 5. 決定台帳

`00.6_Decision_Register.md` に **DEC-010** を追加(既存DECは変更なし。frontmatter の `updated` のみ更新)。

> 組織内チケットの一覧可視から `platform_auditor` を外す(fail closed / 2026-12-05)。一覧(`ORGANIZATION_WIDE_ROLES`)と詳細(`READ_POLICY`)で可視集合が食い違い、一覧だけが組織全件を返していた。詳細側(404)に合わせ、チケットの閲覧ポリシーを `services/api/src/modules/ticket/ticket-visibility-policy.ts` の1か所に寄せる。理由: `platform_auditor` は組織をまたいで監査するロールであり、組織内チケットの一覧を読む必要はないという安全側の暫定(製品判断ではない)。可視範囲の拡張は行わない。**再検討条件: 組織横断の監査要件が定義された時点** / 状態 `Provisional` / 正本 [[WP-P1-SEC-028]]

## 6. 未解決事項・制約

1. **DB依存テストは未実行**。`tests/security/ticket-list.test.ts` と `tests/security/ticket-routes.test.ts` は
   PostgreSQL 起動環境で実行し、全件通ることを確認する必要がある(§7 / §10)。
2. `npx vitest run tests/unit` は **1件だけ失敗**する:
   `tests/unit/performance-runtime.test.ts` > "permits only WP053 and binds its container/source guard to the fixed049 bytes"
   (`SEARCH_REPRO_PRODUCT_SOURCE_MISMATCH`)。これは `ticket-query.ts` のバイト列を WP049 時点
   (`sha256 8b638fc7…`)に固定する性能再現ガードであり、本WPの必須変更(共有定義の参照)で
   バイト列が変わったことによる**想定内の失敗**である。守っているのは性能ベースラインであり、
   本WPの許容パス外で更新すると性能再現の意味を壊すため、変更していない。
   `ticket-query.ts` の現在の SHA-256 は `c8493ea3dd3341b8721672d91920f5d172724936abe24f73f6b56b46a7cb7551`。
   性能WP(WP-P2-PERF-049/050/051 系)での再基準化、またはリードの判断が必要。
3. `INTERNAL_VISIBLE_ROLES`(内部メモ・内部添付の可視性)は platform_auditor を含んだままである。
   チケット本体の可視とは独立した別ポリシーであり、本WPでは変更していない(§3 #15)。
4. 参考: `services/api/src/modules/assets/assets.routes.ts:115` に資産向けの同形ロール配列
   (`agent, org_admin, auditor, platform_admin`)がある。チケットの閲覧ポリシーではないため本WPでは
   変更していない。他ドメインの同種監査は WP §5 のとおり後続WPに分ける。
5. `npm run lint` はリポジトリ全体では**既存の** 46 errors(`evidence/WP-P3-KNWUI-061/prototype/*.js`)で
   失敗する。本WPの変更ファイルは個別 eslint で通過しており、この失敗は本WPに起因しない
   (`git status` でも当該ファイルは未変更)。WP §7 の「npm run lint が通る」はリポジトリ全体としては
   未充足であり、リードの判断が必要。
6. 人間のセキュリティレビュー(AGENTS.md §1.16)は未実施。リード/レビュアーが行う。
6. コミットはしていない(レビュー後にリードが行う)。§13 Execution Log もリードが追記する。

---

## 7. 追記: 2026-12-05 マージ可能化(PR #35)

### 7.1 前回の未解決事項の解消

| # | 前回の状態 | 今回 |
|---|---|---|
| 1 | DB依存テスト未実行 | **実行済み**。CI と同じ PostgreSQL/SeaweedFS/ClamAV(同一 digest、amd64 エミュレーション)で `ticket-list` + `ticket-routes` **46 passed**。全セキュリティスイートも 44 files / 1196 passed |
| 2 | `performance-runtime` が1件失敗 | **解消(fail closed)**。`SEARCH_STATIC_BASIS` に現物(`c8493ea3…`)を記録し `approved: false` とした。WP053 の静的準備は `SEARCH_STATIC_BASIS_NOT_APPROVED` で停止し、承認入力の再作成・承認は [[WP-P2-PERF-060]] で行う。履歴上の `LEGACY_SEARCH_049_BASELINE` は不変 |
| 5 | `npm run lint` が全体で失敗(既存46 errors) | **成功**。原因だった `evidence/WP-P3-KNWUI-061/prototype/*.js` は PR #33 で削除済み |
| 6 | 人間のセキュリティレビュー未実施 | **未実施のまま**(PR #35 のレビューで行う) |
| 7 | 未コミット | コミット済み(ブランチ `wp/WP-P1-SEC-028`、PR #35) |

### 7.2 実行した検証(このブランチ)

| コマンド | 終了コード | 結果 |
|---|---|---|
| `npx vitest run tests/unit` | 0 | 128 files / 4995 passed / 26 skipped(既存の承認済み skip) |
| `npx vitest run tests/security`(CI 条件) | 0 | 44 files / 1196 passed |
| `npx vitest run tests/security/ticket-list.test.ts tests/security/ticket-routes.test.ts` | 0 | 46 passed |
| `npm run typecheck` | 0 | 全 workspace |
| `npm run lint` | 0 | 全体 |
| `npm run format:check` | 0 | 全ファイル |
| `npm run check:all` | 0 | paths / architecture / images / skips / unwired / traceability / workpackages |
| `node tools/check_allowed_paths.mjs --changed --wp WP-P1-SEC-028 --base main` | 0 | 18 paths OK |

### 7.3 性能基準の移動(§4 追記)

- `tools/performance/runtime.mjs`: `SEARCH_STATIC_BASIS`(現物 `c8493ea3…` / approved: false)と
  `assertSearchStaticBasis` を追加した。`createSearchProductSourceGuard` は WP053 だけ新しい基準を使い、
  050/051 は従来どおり `LEGACY_SEARCH_049_BASELINE` を使う。
- `tests/unit/performance-runtime.test.ts`: 「現物の sha256 が記録と一致すること」「承認までは走らないこと」を
  固定した。製品の実装が動けばテストが落ちる。
- 性能目標値・閾値・計測結果は変更していない。
