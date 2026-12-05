---
project: SOLVI
doc_id: "WP-P1-CI-061"
title: "未配線の検証(カバレッジ・a11y)をCIで実行し、E2Eの現状を測る"
category: "06_WorkPackages"
type: "workpackage"
status: "baseline"
version: "0.1.0"
created: "2026-12-06"
updated: "2026-12-06"
owner: "SOLVI Product Team"
tags: ["workpackage", "p1", "ci", "verification"]
source_of_truth: true
implementation_status: "in-progress"
story_points: 5
risk: "medium"
workstream: "CI"
phase: "P1"
requirement_ids: ["NFR-MNT-001", "NFR-UX-002"]
depends_on: ["WP-P1-CI-006", "WP-P1-CI-032"]
aliases: ["WP-P1-CI-061"]
---

# WP-P1-CI-061: 未配線の検証(カバレッジ・a11y)をCIで実行し、E2Eの現状を測る

| 項目 | 値 |
|---|---|
| Phase | P1 |
| Workstream | CI |
| Risk | medium |
| Story Points | 5 |
| Suggested Owner | Tech Lead |
| Parallelizable | No(CI とローカル基盤に触れる) |
| Gate | Gate 1 |

## 1. Purpose

[[WP-P1-CI-032]] の実行で、**実行できるのに CI に載っていない検証**が残っていることが分かった。

| 検証 | 実体 | 現状 |
|---|---|---|
| カバレッジ | `vitest` の単体テスト | 回しているが、どこが測られていないかを誰も見ていない |
| 通し確認(E2E) | `tools/e2e/*.mjs`(13本) | 手で動かす前提。CI では一度も走っていない |
| アクセシビリティ | `npm run check:a11y`(実ブラウザ + axe) | 実サーバとブラウザを要するため CI で走っていない |

いずれも「**実行していない**」ことが緑のまま隠れる種類である。[[04.23_Wiring_Verification]] の
欠陥と同じ形で、コードを読んでも分からず、動かして初めて分かる。

## 2. Requirement IDs

`NFR-MNT-001`, `NFR-UX-002`

## 3. Dependencies

[[WP-P1-CI-006]](CI Quality Gate。Done)、[[WP-P1-CI-032]](未実行検証の判定。Done)

## 4. Scope / Allowed Paths

- `.github/workflows/ci.yml`
- `package.json`(カバレッジ計測の依存。§6 の承認事項)
- `package-lock.json`(同上)
- `vitest.config.ts`(カバレッジの収集設定)
- `tools/e2e/`(CI で走らせるための最小の調整。フローの意味は変えない)
- `tools/check_accessibility.mjs`(CI で走らせるための最小の調整)
- `tools/ci/`(新規。起動と待ち合わせの共通処理を置く場合)
- `docs/planning/06_WorkPackages/06.0_WorkPackage_Register.md`
- `docs/planning/03_Requirements/03.18_Requirements_Traceability_Matrix.md`
- `docs/planning/06_WorkPackages/P1_Foundation/WP-P1-CI-061.md`
- `docs/planning/MANIFEST.md`
- `evidence/WP-P1-CI-061/`

## 5. Out of Scope

- 製品コード・スキーマ・認可・監査の変更。
- **カバレッジの閾値**の決定(計測と保存まで。目標値は別WP/PO判断)。
- E2E の新しいフローの追加(既存13本を CI で走らせることが範囲)。
- **E2E ジョブの配線**。着手時に実測したところ、`tools/e2e/` のフローは現時点で緑ではない
  (11本中5本が NG、4本は isolated UI の FAIL、1本は worker/ClamAV 依存でタイムアウト)。
  赤いジョブを CI に足すと全PRが止まるため、**フローの修復を後続WPに分ける**(§13 に実測を記載)。
- `tools/e2e/ui_state_flow.mjs` の CI 実行。このフローは `docker stop` で API を止めるため、
  CI では別の実行方法(専用ジョブ)が必要であり、本WPでは対象外とする。
- 本番環境・実データでの検証。CI 専用の使い捨て資格情報と合成データだけを使う。

## 6. Deliverables

1. `.github/workflows/ci.yml` に `a11y` ジョブを追加する。
   - 既存の `database` ジョブと同じ**固定 digest** の PostgreSQL / SeaweedFS を使い、
     migrate → bootstrap_roles → seed → API/Web 起動 → axe 検査、の順に実行する。
   - 失敗時はジョブを落とす。`continue-on-error` や `|| true` で隠さない。
2. 単体テストのカバレッジを収集し、artifact として保存する(`unit` ジョブ)。
3. a11y: `npm run check:a11y` を CI で実行する(Playwright の chromium を CI で用意)。
4. E2E の**現状の実測**: `tools/e2e/*.mjs` をすべて実行し、フローごとの OK/NG と失敗理由を
   Evidence に記録する。CI への配線は、フローが緑になってから後続WPで行う(§13)。

### 6.1 新規依存の承認事項(AGENTS.md §1.13)

- **追加**: `@vitest/coverage-v8`
- **理由**: vitest のカバレッジ計測は provider パッケージを要する。テストランナーは既に vitest であり、
  同一バージョン系列の公式パッケージを使うのが最も差分が小さい。
- **代替案**: (a) `NODE_V8_COVERAGE` + 自前集計 — 変換後の位置とソースの対応を自前で持つことになり保守が重い。
  (b) `c8` — ランナーと設定が二重化する。いずれも採らない。
- **ライセンス**: MIT。**メンテナンス**: vitest 本体と同一リポジトリ・同一リリース。
- **承認**: 2026-12-06、Product Owner が本WPの着手とあわせて承認した(§13)。

## 7. Acceptance Criteria

- [ ] `ci.yml` に `a11y` ジョブがあり、PR で実行される
- [ ] a11y ジョブが `npm run check:a11y` を実行し、violation があればジョブが落ちる
- [ ] E2E の現状(フローごとの OK/NG・失敗理由)を実測し、Evidence に記録した
- [ ] E2E を配線しない理由と後続WPを WP §13 に記録した
- [ ] `unit` ジョブがカバレッジを収集し、artifact として保存する
- [ ] どれも「スキップで緑」にしない(`continue-on-error` を使わない)
- [ ] ローカルで同じ手順を再現して実行した Evidence がある

## 8. Verification and Evidence

- `npm run test:unit -- --coverage`(ローカル)
- ローカルでの API/Web 起動 + `tools/e2e/*.mjs` + `npm run check:a11y`
- CI での `e2e` / `a11y` / `unit` ジョブの実行結果

Evidence: `evidence/WP-P1-CI-061/<YYYYMMDD-HHMM>/`

## 9. Security and Audit

- CI 専用の使い捨て資格情報のみを使う(`ci-only-*` を踏襲)。Secret をワークフローへ埋め込まない。
- Playwright のブラウザ取得は公式 CDN から行い、バージョンは lockfile の `playwright` に従う。
- 認可・RLS・監査の変更は無い。

## 10. Rollback

ワークフローの revert で戻る。製品コード・スキーマ・データは変えない。
カバレッジの依存を戻す場合は `package.json` / `package-lock.json` も revert する。

## 11. References

[[04.23_Wiring_Verification]] / [[WP-P1-CI-006]] / [[WP-P1-CI-032]] / [[11.10_Accessibility]]

## 12. Definition of Done

- [ ] §7 をすべて満たす
- [ ] §8 の Evidence を保存した
- [ ] WP台帳・RTM・MANIFEST を更新した
- [ ] Execution Log へ追記した

## 13. Execution Log

| Date | Actor | Commit/PR | Result | Evidence | Notes |
|---|---|---|---|---|---|
| 2026-12-06 | lead (DeepSeek Harness) | (本ブランチ、未マージ) | In progress | `evidence/WP-P1-CI-061/` | PO 承認「Aで進めて」で起票・着手。§6.1 の依存追加も承認 |

### 2026-12-06 実装(カバレッジ + a11y の配線、E2E の実測)

**完了**:

- `unit` ジョブ: `npm run test:unit -- --coverage` に変更し、`coverage/` を artifact として保存する。
  `@vitest/coverage-v8@4.1.12` を追加し、`vitest.config.ts` に収集設定を入れた(§6.1)。
- `a11y` ジョブ: 固定 digest の PostgreSQL/SeaweedFS を起動し、migrate → bootstrap_roles → seed →
  API(`tsx`)と Web(`next dev`)を起動 → `playwright install chromium` → `npm run check:a11y`。
  依存する実チケットは seed から引き、`A11Y_TICKET_ID` として渡す。

**E2E の実測(配線は見送り)**:

| フロー | 結果 |
|---|---|
| `attachment_flow.mjs` | 6 OK の後タイムアウト(worker/ClamAV 依存) |
| `conversation_flow.mjs` | 35 OK / **12 NG** |
| `group_flow.mjs` | 23 OK / **4 NG** |
| `leaver_flow.mjs` | 46 OK / **10 NG** |
| `portal_flow.mjs` | 42 OK / **9 NG** |
| `relation_flow.mjs` | 27 OK / **5 NG** |
| `operations_overview_flow.mjs` / `requester_portal_flow.mjs` / `ticket_queue_flow.mjs` / `user_directory_flow.mjs` | `FAIL ... isolated UI` で終了(各WPの evidence を書く形式) |
| `audit_export_flow.mjs` / `knowledge_search_flow.mjs` / `ui_state_flow.mjs` | 実行せず(docker/DB 依存、ui_state は `docker stop` を使う) |

**判断**: 赤いジョブを CI に足すと全PRが止まるため、E2E の配線は**フロー修復の後続WP**に分ける。
本WPは「現状の実測」までを成果物とする(§5)。

**追加で判明したこと**: `npm run build`(web の `next build`)が失敗する
(`<Html> should not be imported outside of pages/_document` で `/500` の prerender が落ちる)。
compose の web は `next dev` のため本番ビルドは誰も通しておらず、これも「未配線」の一種である。
a11y ジョブは development 構成で動かし、本番ビルドの検証は別WPとする。

**Codex レビュー対応(2026-12-06)**:

- **偽の緑の除去**: Web は `API_BASE_URL` 未設定だと compose の `api:3001` を見に行き、画面がエラー表示になる。
  axe はその画面も「違反0」と判定するため、`API_BASE_URL` を設定したうえで、
  **`/ops` が見出しを含んで描画されること自体**を検査する手順を追加した。
- **黙って省かない**: `db:seed` は**チケットを作らない**(CI の実測で 0 行。ローカルの 11 行は先に実行した
  E2E フローが作ったもの)。検査の前に **API で1件作り**、作れなければジョブを落とす。
  作成した id を `$GITHUB_ENV` で axe の手順へ渡す。

**検証**: `npm run test:unit -- --coverage` → 128 files / 5025 passed、
Statements 49.18% / Branches 51.85% / Functions 45.59% / Lines 49.57%。
`npm run check:a11y` → 16 画面 / violation 0(`API_BASE_URL` を設定して再実行)。
`/ops` → 200 / 43,920 bytes / 見出しを含む。

**2回目の指摘への対応**: 兼務があるためログインに `organizationId` を明示し、
管理画面(`/ops/users`, `/ops/groups`)を本来の姿で検査するため、描画確認と axe を **org_admin** で実行する。
実測: agent は org 未指定だと `organizationId` が null、org_admin なら両画面に中身が出る。

**3回目の指摘への対応**: `/` は `roles.inbox` を持つ利用者を `/inbox` へ 307 で送るため、
「Portalトップ」は**受信箱**を検査していた。検査対象を `/portal` に明示した(`tools/check_accessibility.mjs`)。
実測: org_admin / requester とも `/` → 307 `/inbox`、`/portal` → 200。
