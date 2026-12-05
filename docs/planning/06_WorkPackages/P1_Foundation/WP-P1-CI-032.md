---
project: SOLVI
doc_id: "WP-P1-CI-032"
title: "未実行の検証を実行し、Needs Validation を判定する"
category: "06_WorkPackages"
type: "workpackage"
status: "baseline"
version: "0.1.0"
created: "2026-12-05"
updated: "2026-12-05"
owner: "SOLVI Product Team"
tags: ["workpackage", "p1", "ci", "verification"]
source_of_truth: true
implementation_status: "not-started"
story_points: 5
risk: "medium"
workstream: "CI"
phase: "P1"
requirement_ids: ["NFR-MNT-001"]
depends_on: ["WP-P1-CI-006", "WP-P1-DEV-031"]
aliases: ["WP-P1-CI-032"]
---

# WP-P1-CI-032: 未実行の検証を実行し、Needs Validation を判定する

| 項目 | 値 |
|---|---|
| Phase | P1 |
| Workstream | CI |
| Risk | medium |
| Story Points | 5 |
| Suggested Owner | Tech Lead |
| Parallelizable | No(ローカル DB とコンテナを使う) |
| Gate | Gate 1 |

## 1. Purpose

Fit & Gap 評価で **MUST 37件のうち10件が Needs Validation** と判定された。理由は共通で、DB 依存の検証(`npm run check:rls`、`npm run test:security`)がローカルで実行されておらず、CI の green も参照していないためである。

本WPは、**CI の database ジョブと同じ手順をローカルで再現して実行し、判定を記録する**。コードは変更しない。検証で欠陥が見つかった場合は、このWPで直さず**新しいWPとして起票**する。

### 実行環境の制約(重要)

CI は linux/amd64 で動く。開発機が arm64 の場合、`.github/workflows/ci.yml` の固定 digest は **amd64 専用**で、そのままでは取得できない(実測: `postgres:16.6-alpine@sha256:1d04…` と同タグは arm64 manifest を持たない)。

本WPは、**CI と同じ digest を `--platform=linux/amd64` で取得して実行**し、エミュレーションであることを Evidence に明記する。これにより、イメージの差し替えによる「別物を検証した」状態を避ける。

## 2. Requirement IDs

`NFR-MNT-001`

## 3. Dependencies

[[WP-P1-CI-006]](CI Quality Gate。Done)、[[WP-P1-DEV-031]](本WPの起票)

## 4. Scope / Allowed Paths

- `docs/planning/06_WorkPackages/P1_Foundation/WP-P1-CI-032.md`
- `evidence/WP-P1-CI-032/`

## 5. Out of Scope

- コード・テスト・Migration・CI 設定の変更。**このWPは何も直さない。**
- 検証で見つかった欠陥の修正(別WPとして起票する)。
- 性能再現ガードの再基準化(WP-P2-PERF-060 の領域)。
- 本番環境・実データでの検証。ローカルの使い捨て DB と合成データだけを使う。
- 外部標準(Composable Architecture Standard)の採否判断。

## 6. Deliverables

- `evidence/WP-P1-CI-032/<YYYYMMDD-HHMM>/README.md`:
  - 実行したイメージ(digest・platform・アーキテクチャ)
  - 実行したコマンドと終了コード
  - `check:rls` の結果(全テーブル)
  - `test:security` の結果(ファイル別の pass/fail。**除外したファイルは除外先で個別に実行**)
  - `user-directory-consistency.test.ts` を DB `solvi` で実行した結果
  - Migration の down/up 往復の結果
  - **Needs Validation 10件の判定表**: 実行して合格 / 失敗 / 未実行(理由)
  - 見つかった欠陥の一覧(重要度・再現・想定WP名)
- §13 への実行ログ追記。

## 7. Acceptance Criteria

- [ ] CI と同じ digest の PostgreSQL が起動し、`npm run db:migrate` と `node tools/bootstrap_roles.mjs` が成功する
- [ ] `npm run check:rls` が exit 0 で、全テーブルの判定が記録されている
- [ ] `npm run test:security -- --exclude tests/security/user-directory-consistency.test.ts` の結果がファイル別に記録されている(全件 pass でなくてもよい。失敗は欠陥として記録する)
- [ ] `user-directory-consistency.test.ts` が DB `solvi` で実行され、結果が記録されている
- [ ] `npm run db:rollback` → `npm run db:migrate` → `npm run db:status` が成功する
- [ ] Needs Validation 10件すべてに判定(合格/失敗/未実行)と根拠がある
- [ ] 見つかった欠陥が、重要度・再現手順・想定する後続WP名つきで列挙されている
- [ ] 使い捨てコンテナを停止・削除したことが記録されている(後片付け)
- [ ] コード・テスト・Migration・CI 設定の差分が**無い**

## 8. Verification and Evidence

- 実行コマンドは CI の database ジョブ(`.github/workflows/ci.yml`)に合わせる。
- 実行環境: macOS(arm64)+ Docker。イメージは CI と同じ digest、`--platform=linux/amd64`。
- DB 名は CI と同じ `solvi_wp021_wp020_wp019_wp018_wp015_test`、ユーザーは `solvi_owner`。資格情報はこの検証のためだけの使い捨て。
- Evidence に、実行したコマンド行・終了コード・所要時間・コンテナ名を残す。

## 9. Security and Audit

- 本番の資格情報・実データ・実PIIを使わない。合成データ(seed)のみ。
- コンテナのポートは localhost に限定し、検証後に削除する。
- Evidence に Secret を残さない(検証用の使い捨てパスワードは「ci-only-password」相当であり、実資格情報ではない)。
- このWPはセキュリティ検証の実行そのものであり、結果は人間のレビュー対象になる。

## 10. Rollback / 失敗時の扱い

- コード差分は無いため revert 不要。コンテナは `docker rm -f` で削除する。
- DB コンテナが起動しない・イメージが取得できない場合は、**未実行として記録**し、成功と書かない。原因(ネットワーク、アーキテクチャ、リソース)を明記する。
- テストが失敗した場合、その失敗を**直さない**。欠陥として記録し、後続WPを提案する。

## 11. Codex app Prompt

- 読む正本: 本WP、`.github/workflows/ci.yml` の database ジョブ、`tools/check_rls.mjs`、`tests/security/` の対象一覧、`docs/planning/04_Development/04.16_Test_Strategy.md`(baseline)。
- 手順:
  1. CI と同じ digest のイメージを `--platform=linux/amd64` で取得する。
  2. postgres / seaweedfs / clamav を起動し、health を待つ。
  3. `db:migrate` → `bootstrap_roles` → `db:seed` → `check:rls` → テスト、の順に実行する。
  4. 結果を Evidence に記録し、Needs Validation の判定表を作る。
  5. コンテナを削除する。
- やってはいけないこと:
  - テストが落ちたときに、テスト・期待値・設定を変えて通すこと。
  - 未実行を「合格」と書くこと。
  - 実在の資格情報や実データを使うこと。
  - イメージをタグだけで差し替えて「CI と同じ」と書くこと。

## 12. Definition of Done

- [ ] §7 をすべて満たす
- [ ] §13 に実行コマンド、結果、§7 の充足状況、セキュリティ影響、未解決事項を記録
- [ ] コンテナの後片付けが済んでいる
- [ ] 見つかった欠陥の後続WP提案がある

## 13. Execution Log

| Date | Actor | Commit/PR | Result | Evidence | Notes |
|---|---|---|---|---|---|
| 2026-12-05 | lead (DeepSeek Harness) | 起票 | Review | `evidence/WP-P1-DEV-031/20261205-1656/README.md` | ガバナンスバッチ3で起票 |
| 2026-12-05 | lead (DeepSeek Harness) | (本ブランチ) | Review | `evidence/WP-P1-CI-032/20261205-1710/README.md` | 下記 |

### 2026-12-05 実行(Review 待ち)

**結果**: `check:rls` exit 0、security 44 files / 1181 tests pass(CI 条件)、`user-directory-consistency` 10 tests pass(DB `solvi`)、保留中 WP-P1-SEC-028 の DB テスト 46 tests pass、rollback→migrate→status exit 0。使い捨てコンテナは削除済み。

**Needs Validation**: 10件のうち SEC-02 を **合格**(実行で確認)、ENG-04 を **部分的に合格**(DB スイートと rollback 往復の証跡を追加)。残る8件は未実行(理由付き)。

**判明したこと**: ベースラインのセキュリティスイートは緑でも SEC-06/07 の不整合を検出していなかった(S3 のテストが固定する)。CI の固定 digest は amd64 専用で、arm64 では `--platform=linux/amd64` が必要(runbook 未記載)。

**変更ファイル**: なし(コード・テスト・Migration・CI 設定は無変更)。

**未解決事項**: 残る Needs Validation 8件、CI のカバレッジ/E2E/a11y 未配線、arm64 手順の文書化。
