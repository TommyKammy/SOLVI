---
project: SOLVI
doc_id: "WP-P1-CI-027"
title: "Allowed Paths検査を差分対応にし、無言スキップを無くす"
category: "06_WorkPackages"
type: "workpackage"
status: "baseline"
version: "0.1.0"
created: "2026-12-05"
updated: "2026-12-05"
owner: "SOLVI Product Team"
tags: ["workpackage", "p1", "ci", "governance"]
source_of_truth: true
implementation_status: "not-started"
story_points: 5
risk: "medium"
workstream: "CI"
phase: "P1"
requirement_ids: ["NFR-MNT-001"]
depends_on: ["WP-P1-CI-006", "WP-P1-DEV-026"]
aliases: ["WP-P1-CI-027"]
---

# WP-P1-CI-027: Allowed Paths検査を差分対応にし、無言スキップを無くす

| 項目 | 値 |
|---|---|
| Phase | P1 |
| Workstream | CI |
| Risk | medium |
| Story Points | 5 |
| Suggested Owner | Tech Lead |
| Parallelizable | No(CI と台帳に触れる。他の CI 系WPと同時に進めない) |
| Gate | Gate 1 |

## 1. Purpose

AGENTS.md §2.3 は「§4 Allowed Paths に書かれていないファイルを変更しない」と定め、§1.11 は 1 WP = 1 PR を定める。この2つを支える唯一の機械検査が `npm run check:paths` である。

現状の検査には3つの穴がある(2026-12-05 の実測)。

1. **差分を見ていない。** `tools/check_allowed_paths.mjs` は、WPが宣言したパスがリポジトリ構造に存在するかだけを検査する。PRが実際に変更したファイルと §4 を照合しない。したがって「§4 に無いファイルを変更した PR」は、この検査を通る。
2. **見出しが一致しないWPを無言で飛ばす。** `## 4. Scope / Allowed Paths` を厳密に探すため、叙述調で書かれた **baseline 14件**が paths 0 件として扱われ、検査対象から外れる(`WP-P1-AUD-018`、`WP-P1-AUD-019`、`WP-P1-IDM-011`〜`017`、`WP-P2-PERF-020`、`WP-P2-RTM-019`、`WP-P2-SCAN-012`、`WP-P2-UISTATE-018`、`WP-P2-UISTATE-020`)。検査は「baseline 106件」と表示するが、実際に検査しているのは 92件である。
3. **paths が 0 件でも合格する。** §4 が在って項目が空のWPも exit 0 になる。

本WPは、この検査を「宣言の存在確認」から「宣言と差分の照合」へ変え、飛ばした件数を**数えて落とす**ようにする。ゲートを緑にするためにゲートを弱めない。

### 14件の扱い(このWPの判断)

14件はいずれも**完了済みのWP**であり、当時の §4 は叙述調で書かれている。ここで §4 を補完するには「そのWPが実際に変更したパス」を証跡から確定する必要があり、**推測で書けば履歴の捏造になる**。AGENTS.md §4 は「確認できない場合は報告する」と定める。

したがって14件は、**期限付きの明示的な除外台帳**(`tools/legacy_wp_exemptions.json`)に載せる。除外は次の全てを満たす場合だけ有効で、1つでも欠ければ検査は失敗する。

- WP ID が実在し、`status: baseline` である
- `reason`(除外理由)と `reviewBy`(見直し期限)がある
- `reviewBy` が実行日より未来である
- 除外対象のWPが**今も §4 を持たない**(§4 を書いたのに除外が残っていれば「古い除外」として失敗させる)

新しいWPは除外できない(台帳に載っていないWPが §4 を持たなければ、そのまま失敗する)。

## 2. Requirement IDs

`NFR-MNT-001`

## 3. Dependencies

[[WP-P1-CI-006]](CI Quality Gate。Done)、[[WP-P1-DEV-026]](本WPの起票。Review)

前提: AGENTS.md §2.3・§1.11 が accepted。CI の `check:paths` ステップは既に存在する(`.github/workflows/ci.yml`)。

## 4. Scope / Allowed Paths

- `tools/check_allowed_paths.mjs`
- `tools/legacy_wp_exemptions.json`(新規)
- `tests/unit/check-allowed-paths.test.ts`(新規)
- `.github/workflows/ci.yml`
- `package.json`(`check:paths:changed` を追加する場合のみ。依存パッケージは追加しない)
- `docs/planning/04_Development/04.22_Gate_Definitions.md`(ゲートの説明に検査の意味を1段落追加する場合のみ)
- `docs/planning/06_WorkPackages/P1_Foundation/WP-P1-CI-027.md`
- `evidence/WP-P1-CI-027/`

## 5. Out of Scope

- 14件のWPの §4 の補完。**証跡から確定できないため行わない**(§1 の判断)。各WPを次に触るWPが、そのときの変更範囲を §4 として書く。
- 14件のWPの本文・statusの変更。
- 他の検査(`check:skips`、`check:images`、`check:architecture`)の仕様変更。
- ブランチ名の規約変更、CODEOWNERS の変更。
- 新規の依存パッケージ。**追加しない**。

## 6. Deliverables

- `tools/check_allowed_paths.mjs`:
  - WPの `status` が `baseline|accepted` のものを対象にする(現行どおり)。
  - `## 4. Scope / Allowed Paths` が無いWPは、除外台帳に有効な項目が無ければ **失敗**(WP ID と理由を出す)。テスト用・索引ファイル等をWPとして数えない規則は現行の拡張子/IDの扱いを保つ。
  - 見出しが「近いが一致しない」場合は、**「見出し不一致」と「見出し無し」を区別して**表示する(黙って0件にしない)。
  - §4 が在るのにパスが 0 件なら **失敗**。
  - 除外台帳の検証(存在しないWP、期限切れ、§4 が在るのに残っている除外)で **失敗**。
  - `--changed --wp <WP ID> [--base <git ref>]`: `git diff --name-only <base>...HEAD` を計算し、`--wp` の §4 に含まれない変更ファイルがあれば **失敗**(各ファイルと、それが含まれるべきWPを表示)。基準未指定時は `origin/HEAD` ではなく `git merge-base HEAD <base>` を明示的に使う。差分が0件なら成功。
  - `--changed` は、除外WPを対象にした場合に**失敗**する(除外は存在確認だけで、差分の照合には使えない)。
  - 既存の呼び出し(`node tools/check_allowed_paths.mjs`)は従来どおり全WPの宣言を検査し、exit 0 で終わる。
- `.github/workflows/ci.yml`: `pull_request` で、ブランチ名 `wp/<WP ID>` からWP IDを取り出し、`--changed` を実行するステップを追加する。ブランチ名からWP IDが取れない場合は**失敗**(理由を出し、例外コメントで逃げられないようにする)。`push: branches: [main]` では実行しない。
- `tests/unit/check-allowed-paths.test.ts`: 次を固定する(DB不要のvitest)。
  1. §4 が無いWP → 非0終了、WP ID が出力に含まれる
  2. 見出しが `## 4. Scope` のように不一致 → 「不一致」と出力され、非0終了
  3. §4 は在るが項目 0 件 → 非0終了
  4. 有効な除外 → 成功し、除外件数が出力に含まれる
  5. 期限切れ除外 / 存在しないWPの除外 / §4 が在るWPの除外 → いずれも非0終了
  6. `--changed` で §4 内の変更のみ → 成功、§4 外の変更 → 非0終了
- `evidence/WP-P1-CI-027/<YYYYMMDD-HHMM>/README.md`: 実行コマンド、結果、14件の除外一覧と期限、除外を使わない新規WPが失敗することを示した実行例。

## 7. Acceptance Criteria

- [ ] `node tools/check_allowed_paths.mjs` が exit 0 で、出力に検査したWP件数・パス件数・**除外件数**が含まれる
- [ ] §4 を持たない新規WPを追加した状態で実行すると exit 1 になり、そのWP ID が出力される
- [ ] §4 が在って項目が 0 件のWPを追加した状態で実行すると exit 1 になる
- [ ] 除外台帳の `reviewBy` を過去日にすると exit 1 になる
- [ ] `--changed --wp WP-P1-CI-027 --base <base>` が、本WPの §4 内の変更だけで exit 0 になる
- [ ] §4 外のファイルを変更した状態で `--changed` を実行すると exit 1 になり、そのファイルが出力される
- [ ] 除外対象WPに §4 を書き足すと exit 1 になる(古い除外の検出)
- [ ] `npx vitest run tests/unit/check-allowed-paths.test.ts` が全件通る
- [ ] `npm run check:skips` が通る(テストを skip していない)
- [ ] `npm run lint` と `npm run typecheck` が通る
- [ ] `package.json` に新しい依存パッケージが無い(`git diff` に `dependencies`/`devDependencies` の追加が無い)
- [ ] CI の pull_request 実行で、WP ID を含まないブランチ名が `integration` ラベル無しで失敗する(workflow の静的確認でよい)

## 8. Verification and Evidence

- 実行: `node tools/check_allowed_paths.mjs`、`npx vitest run tests/unit/check-allowed-paths.test.ts`、`npm run lint`、`npm run typecheck`、`npm run check:skips`。
- `--changed` の検証は、作業ブランチを基準に実際の差分で行う(コミット済みの状態で実行する)。
- Evidence: `evidence/WP-P1-CI-027/<YYYYMMDD-HHMM>/README.md`。

## 9. Security and Audit

- 本WPはソース検査とCIを変更する。実行時の認可・データ・秘密への影響は**なし**。
- ただし本検査は「スコープ統制」の唯一の機械的な担保である。除外台帳は**ゲートを弱める仕組み**になり得るため、次を守る。
  - 除外は14件の既存WPに限り、理由と期限を必須にする。
  - 例外の追加・期限延長はPRで説明し、レビューを受ける。
  - 除外件数を検査の出力に常に表示する(減っていないことが見えるようにする)。
- セキュリティ関連PRではないが、AGENTS.md §2.3 の統制に直接触れるため、人間のレビューを要する。

## 10. Rollback / 失敗時の扱い

- 本WPのPRを revert する。CI のステップが消え、従来の「存在確認のみ」に戻る(その状態は §1 の穴が戻ることでもあるため、revert の理由をPRに残す)。
- 除外台帳のみを revert すると、14件が失敗扱いになる。**部分 revert をしない**。

## 11. Codex app Prompt

- 読む正本: 本WP、`docs/planning/AGENTS.md` §2.3・§1.11、[[WP-P1-CI-006]]、`tools/check_allowed_paths.mjs`、`.github/workflows/ci.yml`。
- 手順:
  1. 現行の検査を実行し、14件が無言で飛ばされることを再現する(`node tools/check_allowed_paths.mjs` の出力と、14件の一覧)。
  2. §6 の失敗条件を実装し、各条件をテストで固定する。
  3. 14件の除外台帳を作る。**理由は「テンプレート以前の叙述調WP。§4は証跡から確定できる場合に、次に触るWPが書く」**とし、期限を `2027-03-31` にする。
  4. CI に `--changed` ステップを追加する。
  5. 検証を実行し、§13 に貼る。
- やってはいけないこと:
  - 14件のWPに §4 を推測で書き足すこと。
  - 除外台帳を「新規WPも追加できる」形にすること。
  - 検査を緑にするために、失敗条件を警告に落とすこと。
  - 既存の `check:paths` の呼び出し名を変えて、CI から外すこと。

## 12. Definition of Done

- [ ] §7 をすべて満たす
- [ ] §13 に変更ファイル、実行コマンドと結果、§7 の各項目の充足状況、セキュリティ影響、未解決事項を記録
- [ ] Migration は無いこと、rollback が PR revert であることを明記
- [ ] 除外14件の期限と理由が台帳に記載されている
- [ ] 人間のレビュー

## 13. Execution Log

| Date | Actor | Commit/PR | Result | Evidence | Notes |
|---|---|---|---|---|---|
| 2026-12-05 | lead (DeepSeek Harness) | 起票 | Review | `evidence/WP-P1-DEV-026/20261205-1608/README.md` | ガバナンスWPで起票 |
| 2026-12-05 | impl-ci-027 (DeepSeek Harness) | (本ブランチ) | Review | `evidence/WP-P1-CI-027/20261205-1627/README.md` | 下記 |

### 2026-12-05 実装(Review 待ち / lint は既存要因で未充足)

**変更ファイル**: `tools/check_allowed_paths.mjs`(再構成)、`tools/legacy_wp_exemptions.json`(新規14件)、`tests/unit/check-allowed-paths.test.ts`(新規24テスト)、`.github/workflows/ci.yml`(architectureジョブに `fetch-depth: 0` とPR専用の差分照合ステップ)。

**Migration**: なし。rollback は PR の revert。

**検証**: `node tools/check_allowed_paths.mjs` exit 0(109 WP / 1205 paths / 14 exemptions)、`npx vitest run tests/unit/check-allowed-paths.test.ts` 24 passed、`npm run typecheck` exit 0、`npm run check:architecture` exit 0、`npm run check:skips` exit 0。`npm run lint` は既存の失敗(`evidence/WP-P3-KNWUI-061/prototype/*.js` の no-undef 46件、本WP未変更)で exit 1。本WPの変更ファイル単体の eslint は 0。

**セキュリティ影響**: なし。ただし検査はスコープ統制の唯一の機械担保であり、除外台帳の追加・延長はレビュー対象。

**未解決事項**: リポジトリ全体の lint 失敗(既存)、CI 上の初回実行。

### 2026-12-05 PR #33 で判明した追加変更

CI の初回実行で、統合PR(`codex/fitgap-integration-20261205`)がブランチ名ゲートで失敗した。単一WPに紐付かない統合PRを表現する手段が無かったため、**`integration` ラベルが付いた PR に限り照合を省略し、人間のレビューで担保する**例外を追加した。どちらの条件も満たさない場合は従来どおり失敗する(fail closed)。

### 2026-12-05 Codex レビュー指摘への対応(PR #33)

1. **Vault相対の宣言が2つのパスに解決されていた (P1)** — `normalizeAllowedPath` が生の値と `docs/planning/` 配下の両方を候補にしていたため、リポジトリ直下の同名パス(別物)まで許可していた。**1つのパスにだけ解決**するよう修正し、単体テストで固定した。
2. **リネームの移動元を見ていなかった (P2)** — `git diff --name-only` は移動先しか返さないため、範囲外のファイルを許可ディレクトリへ「移動」する変更が通っていた。`git diff --name-status -z -M` を使い、**リネーム/コピーは移動元と移動先の両方**を検査する。パースは純粋関数 `parseNameStatus` に切り出し、単体テストで固定した。
3. **日本語やタブを含む名前が引用されて一致しなかった (P2)** — 既定の `git diff` 出力は特殊文字を含むパスを引用するため、範囲内の変更が範囲外と判定されていた。`-z`(NUL区切り)に切り替え、`tools/日本語 ファイル.md` のような名前も正しく扱うことを単体テストで固定した。
