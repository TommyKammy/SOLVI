---
project: SOLVI
doc_id: "WP-P1-AUD-030"
title: "拒否監査の書き込み失敗を観測可能にする"
category: "06_WorkPackages"
type: "workpackage"
status: "baseline"
version: "0.1.0"
created: "2026-12-05"
updated: "2026-12-05"
owner: "SOLVI Product Team"
tags: ["workpackage", "p1", "audit", "observability"]
source_of_truth: true
implementation_status: "not-started"
story_points: 5
risk: "medium"
workstream: "AUD"
phase: "P1"
requirement_ids: ["AUD-001", "NFR-SEC-003"]
depends_on: ["WP-P1-AUD-004", "WP-P1-DEV-029"]
aliases: ["WP-P1-AUD-030"]
---

# WP-P1-AUD-030: 拒否監査の書き込み失敗を観測可能にする

| 項目 | 値 |
|---|---|
| Phase | P1 |
| Workstream | AUD |
| Risk | medium |
| Story Points | 5 |
| Suggested Owner | Security Reviewer |
| Parallelizable | Yes(監査記録の観測のみ。認可の意味論を変えない) |
| Gate | Gate 1 |

## 1. Purpose

拒否監査は「拒否された操作が試みられた」ことの検知材料であり、Gate 1 の必須監査(`auth.login.denied` / `authz.access.denied`)である。現状は次の2点で、**失敗しても誰も気付けない**。

1. 生産経路の `PoolDenialRecorder` に `onError` が渡っていない(`services/api/src/main.ts:137`)。`denial-recorder.ts:36-40` は `this.onError?.(error)` を呼ぶだけなので、失敗は**無音**で捨てられる。コードのコメントは「ログには残し、監視で気付けるようにする」と書いているが、配線が無い。
2. `pool.connect()` が `try` の外にある(`denial-recorder.ts:29`)。DB不達時は `record()` が reject し、**拒否を返す代わりに 500 になり得る**。拒否監査の失敗で拒否の結果を覆さない、という設計意図に反する。

本WPは、拒否監査の失敗を**観測可能**にし、**拒否の結果を覆さない**ことを保証する。失敗時の意味論(拒否リクエスト自体を失敗させるか、durable retry するか)は決めない(§5・ADR)。

## 2. Requirement IDs

`AUD-001`, `NFR-SEC-003`

## 3. Dependencies

[[WP-P1-AUD-004]](Append-only Audit基盤。Done)、[[WP-P1-DEV-029]](本WPの起票)

前提: [[ADR-0009_Append_Only_Audit]] が accepted。監査の append-only と外部アンカーは変更しない。

## 4. Scope / Allowed Paths

- `services/api/src/common/audit/denial-recorder.ts`
- `services/api/src/main.ts`
- `packages/shared/src/observability/metrics.ts`
- `tests/unit/denial-recorder.test.ts`(新規)
- `docs/planning/06_WorkPackages/P1_Foundation/WP-P1-AUD-030.md`
- `evidence/WP-P1-AUD-030/`

## 5. Out of Scope

- **失敗時の意味論の決定**: 拒否リクエストを 5xx にするか、durable retry に載せるか、そのまま返すか。これは ADR で決める(NFR-SEC-003 の「監査書込み失敗時に業務を失敗させる」は成功時の業務処理を指し、拒否の応答は別)。本WPは**観測**までを行う。
- Outbox/ジョブによる監査の再送実装。
- 監査イベントのスキーマ、保持期限、外部アンカー。
- `NoopDenialRecorder` を使う経路(自動クローズ等)の変更。
- 他の監査(成功時の監査)の失敗時の扱い。

## 6. Deliverables

- `denial-recorder.ts`:
  - `pool.connect()` の失敗も含め、**どの失敗でも例外を外へ出さない**。
  - `onError` の呼び出し自体が投げても握りつぶす(監査の失敗で拒否を壊さない)。
  - 失敗の種類(接続・書き込み)を引数で区別できるようにする(例: `onError(error, { stage: 'connect' | 'write' })`)。呼び出し側のログとメトリクスで切り分けられるようにする。
- `packages/shared/src/observability/metrics.ts`: `solvi.audit.denial_write_failures` カウンタを追加し、`recordDenialAuditFailure(stage)` を公開する。`index.ts` は `export *` のため追加の配線は不要。
- `services/api/src/main.ts`: `new PoolDenialRecorder(db.authPool(), onError)` を渡す。`onError` は `logger.error` で構造化ログを出し、`recordDenialAuditFailure(stage)` を呼ぶ。**秘密・個人情報を属性に入れない**(エラーメッセージのみ。必要なら先頭500文字に切る)。
- `tests/unit/denial-recorder.test.ts`(DB不要。pg.Pool をモック):
  1. 成功時: BEGIN/COMMIT が実行され、`onError` は呼ばれない
  2. 書込み失敗: ROLLBACK が呼ばれ、`onError(error, {stage:'write'})` が1回、例外は外へ出ない
  3. 接続失敗: `onError(error, {stage:'connect'})` が1回、例外は外へ出ない、client の release を呼ばない
  4. `onError` が投げる場合: `record()` は reject しない
- Evidence: `evidence/WP-P1-AUD-030/<YYYYMMDD-HHMM>/README.md`。

## 7. Acceptance Criteria

- [ ] `npx vitest run tests/unit/denial-recorder.test.ts` が全件通る
- [ ] 接続失敗・書込み失敗のいずれでも `record()` が reject しない(テストで固定)
- [ ] `onError` が投げても `record()` が reject しない(テストで固定)
- [ ] `main.ts` の生産配線が `onError` を渡しており、`logger.error` と `recordDenialAuditFailure` を呼ぶ(コードで確認)
- [ ] `solvi.audit.denial_write_failures` がメトリクスとして定義され、参照箇所がある(`npm run check:unwired` の「公開されているが誰も使っていない関数」に該当しない)
- [ ] `npm run typecheck` が通る
- [ ] `npm run check:architecture` が通る
- [ ] `npx eslint <変更ファイル>` が通る
- [ ] 既存の `tests/unit` に回帰が無い
- [ ] 人間のレビュー(監査経路)
- [ ] ログ・メトリクスに秘密・個人情報を出していない(属性を確認)

## 8. Verification and Evidence

- 実行: `npx vitest run tests/unit/denial-recorder.test.ts`、`npm run typecheck`、`npm run check:architecture`、`npm run check:unwired`、`npx vitest run tests/unit`。
- DB/スタックは不要(モックで検証)。ただし本番配線の確認はコード読取。
- Evidence: `evidence/WP-P1-AUD-030/<YYYYMMDD-HHMM>/`。

## 9. Security and Audit

- 監査経路に触れる。**拒否の結果を覆さない**ことを保証する変更であり、可視性は増えるが権限は増えない。
- ログに載せるのはエラー種別とメッセージのみ。入力本文・主体ID・トークンを載せない(AGENTS.md §1.8 / 02.17 §4)。
- 人間のレビューが必要(AGENTS.md §1.16「監査」)。

## 10. Rollback / 失敗時の扱い

- PR を revert する(コードのみ。Migration なし)。revert すると無音の状態に戻るため、理由をPRに残す。
- 新しいメトリクスの追加は監視側のダッシュボードを要求しない(未使用でも害はない)。アラートを足す場合は別PR。

## 11. Codex app Prompt

- 読む正本: 本WP、[[ADR-0009_Append_Only_Audit]]、`services/api/src/common/audit/denial-recorder.ts`、`services/api/src/main.ts`、`packages/shared/src/observability/metrics.ts`、`docs/planning/02_Architecture/02.17_Audit_Event_Catalog.md`(baseline)。
- 手順:
  1. 現行の握り潰しと `connect()` の位置を確認する。
  2. 失敗の種類を区別して通知する。例外を外へ出さない。
  3. 生産配線に `onError` を渡し、ログとメトリクスへ接続する。
  4. 4ケースの単体テストを書く。
- やってはいけないこと:
  - 失敗時にリクエストを 5xx にすること(意味論は ADR 未決)。
  - 監査イベントの型・スキーマを変えること。
  - エラーメッセージに入力本文・トークン・メールアドレスを載せること。
  - テストを skip すること。

## 12. Definition of Done

- [ ] §7 をすべて満たす
- [ ] §13 に変更ファイル、実行コマンドと結果、§7 の充足状況、セキュリティ影響、未解決事項を記録
- [ ] Migration は無いこと、rollback が PR revert であることを明記
- [ ] 人間のレビュー

## 13. Execution Log

| Date | Actor | Commit/PR | Result | Evidence | Notes |
|---|---|---|---|---|---|
| 2026-12-05 | lead (DeepSeek Harness) | 起票 | Review | `evidence/WP-P1-DEV-029/20261205-1647/README.md` | ガバナンスバッチ2で起票 |
| 2026-12-05 | lead (DeepSeek Harness) | (本ブランチ) | Review | `evidence/WP-P1-AUD-030/20261205-1650/README.md` | 下記 |

### 2026-12-05 実装(Review 待ち)

**変更ファイル**: `denial-recorder.ts`(接続失敗の取扱い・例外を外へ出さない・stage 通知)、`main.ts`(onError の配線、ログとメトリクス)、`metrics.ts`(`solvi.audit.denial_write_failures` と `recordDenialAuditFailure`)、`tests/unit/denial-recorder.test.ts`(6ケース)。

**Migration**: なし。rollback は PR の revert。

**検証**: `npx vitest run tests/unit/denial-recorder.test.ts` 6 passed、`npx vitest run tests/unit` 124 files / 4924 passed / 26 skipped、`npm run typecheck` exit 0、`npm run check:architecture` exit 0、`node tools/check_unwired.mjs` exit 0、`node tools/check_no_skipped_tests.mjs` exit 0、変更4ファイルの eslint exit 0。

**セキュリティ影響**: 監査の観測性向上(権限は増えない)。秘密・個人情報はログ属性に載せない。人間のレビューが必要。

**未解決事項**: 拒否監査失敗時の意味論は ADR 未決(§5)。Prometheus 未接続のためカウンタの実在確認は静的のみ。監視ダッシュボード・アラートは別PR。
