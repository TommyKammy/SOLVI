---
project: SOLVI
doc_id: "WP-P2-PERF-060"
title: "失われた性能比較の基準を現行コミット基準で取り直す"
category: "06_WorkPackages"
type: "workpackage"
status: "baseline"
version: "0.2.0"
created: "2026-11-17"
updated: "2026-12-06"
owner: "SOLVI Product Team"
tags: ["workpackage", "p2"]
source_of_truth: true
implementation_status: "review"
story_points: 8
risk: "medium"
workstream: "PERF"
phase: "P2"
requirement_ids: ["NFR-PERF-001", "NFR-PERF-002"]
---

# WP-P2-PERF-060: 失われた性能比較の基準を現行コミット基準で取り直す

| 項目 | 値 |
|---|---|
| Phase | P2 |
| Workstream | PERF |
| Risk | medium |
| Story Points | 8 |
| Suggested Owner | Tech Lead |
| Parallelizable | Yes(`tools/performance/` と性能テストに触れる他のWPと同時に進めない) |
| Gate | Gate A |

> **`baseline`(2026-12-06、Product Owner 承認)**。[[00.6_Decision_Register]] DEC-009 の「置き換え」側。
> 元の作業環境が見つかった場合は `archived` とするが、**2026-12-06 時点で失われた6版の復元は不能**と確認した
(ローカルの git object DB に残っていたのは WP049 の1版 `f437762…` のみ。`08a0904` / `035288f` / `d66537c` /
`15016d7` / `1d5e0ec` / `1e491c9` は取得できない)。したがって §6 は「現行コミットを新しい比較の基準として
取り直す」経路で実装する。

## 1. Purpose

公開リポジトリは `751d6ae`(Publish current SOLVI development snapshot、2026-11-10)で 2026-10-03〜11-10 の履歴を1コミットに潰している。そのため、性能比較の道具(`tools/performance/`)が `git show <ref>:<path>` で読む旧ソース6版と、WP-P2-PERF-053 の承認入力・証拠(`evidence/WP-P2-PERF-053/20261006-approval/` と、commit `82afbaee` 時点の `evidence/` 目録)が失われた。これらに依存する単体テスト26件は DEC-009 により期限付きで skip している。

このWPは、失われた基準に頼らず、**現行コミットを基準として**比較の入力を取り直し、skip したテストを置き換える。

## 2. Requirement IDs

`NFR-PERF-001`, `NFR-PERF-002`

## 3. Dependencies

なし(DEC-009 の skip が入っていること)。

## 4. Scope / Allowed Paths

- `tools/performance/`
- `tests/unit/performance-runtime.test.ts`
- `tests/unit/performance-search-static-cli.test.ts`
- `tests/fixtures/performance/`
- `evidence/WP-P2-PERF-060/`
- `docs/planning/06_WorkPackages/P2_Ticket_MVP/WP-P2-PERF-060.md`
- `docs/planning/06_WorkPackages/06.0_WorkPackage_Register.md`
- `docs/planning/03_Requirements/03.18_Requirements_Traceability_Matrix.md`
- `docs/planning/00_Index/00.6_Decision_Register.md`
- `docs/planning/MANIFEST.md`

## 5. Out of Scope

- 製品コード(`services/`、`apps/`、`packages/`)の変更。
- 性能目標値(NFR-PERF-001/002 の閾値)の変更。
- 失われた計測結果そのものの再現(結果ではなく比較の入力を取り直す)。

## 6. Deliverables

- 旧ソース6版(WP044〜048 の基準、ref `08a0904` / `035288f` / `d66537c` / `15016d7` / `1d5e0ec` / `1e491c9`)に代わる比較の基準。現行コミットに存在するバイト列を fixture としてコミットし、`git show` に依存しない読み方にする(WP049 の基準で行った方法と同じ)。
- WP-P2-PERF-053 の承認入力(`inputs.json`、`corpus.json`、ソース目録、凍結した `evidence/` の目録)を現行コミット基準で作り直し、改めて承認を受ける。
- DEC-009 で skip した26件の置き換え(skip の解除、または同じ性質を検査する新しいテスト)。

## 7. Acceptance Criteria

1. [x] `tests/unit/performance-runtime.test.ts` と `tests/unit/performance-search-static-cli.test.ts` に DEC-009 の `SKIP-UNTIL` が1件も残らない。(`check:skips` → skip 0件)
2. [x] 両テストファイルが CI の単体テストで全件通る(shallow clone でも通る。`git show` で過去のコミットを読まない)。(`readBaselineFixture` が fixture を読む)
3. [x] 固定した基準のバイト列は sha256 で照合され、1バイトでも変われば失敗する検査が残っている。(`compilePinnedTicketQuery` と `assertSearchStaticBasis`)
4. [x] 新しい承認入力は人間が承認し、その記録が `evidence/WP-P2-PERF-060/` にある。(`20261206-approval/README.md`、2026-12-06 Product Owner)

## 8. Verification and Evidence

- `npm run test:unit`、`npm run check:skips`、`npm run check:all`
- 承認入力の sha256 と承認者の記録

Evidence: `evidence/WP-P2-PERF-060/<YYYYMMDD-HHMM>/`

## 9. Security and Audit

- テストと計測道具のみ。製品の認可・RLS・監査は変えない。
- 計測用の合成データのみを使う。実データ・Secret を fixture や証拠に含めない。

## 10. Rollback / 失敗時の扱い

Migration なし。変更を戻すと DEC-009 の skip の状態に戻る。

## 11. Codex app Prompt

```text
WP-P2-PERF-060だけを実装してください。製品コードは変更しない。
- 失われた旧ソース6版に代わる基準を現行コミットから作り、fixture として読む。
- WP053 の承認入力を現行コミット基準で作り直し、承認を受ける。
- DEC-009 の skip 26件を置き換え、check:skips と test:unit を通す。
```

## 12. Definition of Done

- [x] §7をすべて満たす
- [x] §8のEvidenceを保存した(`evidence/WP-P2-PERF-060/20261206-0630/` と `20261206-approval/`)
- [x] WP台帳・RTM・Decision Register・MANIFESTを更新した(DEC-009 に完了を追記)
- [x] Execution Logへ追記した

## 13. Execution Log

| Date | Actor | Commit/PR | Result | Evidence | Notes |
|---|---|---|---|---|---|
| 2026-12-05 | Claude | - | Draft | - | DEC-009 の置き換え側として起票。元の環境が見つかれば archived とする。 |
| 2026-12-06 | lead (DeepSeek Harness) | (本ブランチ、未マージ) | **In progress** | `evidence/WP-P2-PERF-060/` | Product Owner が baseline 化を承認。下記 |

### 2026-12-06 着手(baseline 化と実装方針)

**承認**: 2026-12-05、Product Owner が「PERF-060 を baseline 化して着手」を承認した(PR #35 のレビューと同日)。
あわせて [[WP-P1-SEC-028]] の §4 追記(性能ハーネスの基準移動)も承認済み。

**確認した制約(2026-12-06)**: 失われた6版のソースは復元できない。ローカルの git object DB に
残っていたのは WP049 の `ticket-query.ts`(blob `f437762…` / sha256 `8b638fc7…`)だけで、
`08a0904` / `035288f` / `d66537c` / `15016d7` / `1d5e0ec` / `1e491c9` の commit object は存在しない。
したがって「過去版の比較を復活させる」のではなく、**現行コミットのバイト列を新しい基準として固定し、
`git show` に依存しない読み方へ移す**。過去版の名前(`LEGACY_*_BASELINE.ref`)は履歴の目印として残すが、
pin するのは fixture のバイト列である。

**実装の分割**:

1. 基準の fixture 化: `tests/fixtures/performance/` に現行ソースの fixture を置き、
   `installLegacy*` の読み取りを `git show` から fixture へ切り替える。
2. DEC-009 の skip 18件(`performance-runtime`)を、fixture 基準の期待値へ置き換える。
3. WP053 の承認入力を現行コミット基準で作り直し、8件(`performance-search-static-cli`)を戻す。
4. 承認入力の人間承認後、`SEARCH_STATIC_BASIS.approved` を true にする(SEC-028 で false にした)。

### 2026-12-06 実装(第1段: 基準の fixture 化と skip 18件の復帰)

**完了**:

- `tests/fixtures/performance/current-ticket-query.ts.source`(sha256 `c8493ea3…`)と
  `current-user-admin.service.ts.source`(sha256 `eafa1eeb…`)を追加した。現行コミットのバイト列を
  fixture として固定し、WP044〜048 の基準はこれを指す。
- `LEGACY_*_BASELINE` に `fixturePath` を追加し、`sourceSha256` を fixture の sha256 へ更新した。
  `ref` は履歴上の由来を示す目印として残す。WP049(`a49ecbd`)は公開 blob から復元できたため、
  当時のバイト列と fixture(`legacy-search-049-ticket-query.ts.source`)を維持する。
- `runtime.mjs` の `git show` 読み取り7か所を `readBaselineFixture()` に置き換えた。
  `git show` を実行する箇所は無くなった(コメントのみ)。
- `tests/unit/performance-runtime.test.ts` の **skip 18件を解除**し、現行基準の期待値へ更新した
  (旧版どうしのバイト列の差に依存していた2件は、成果物の非同質性と別バイト列の拒否へ置き換え)。

**検証**: `npx vitest run tests/unit` → 128 files / **5013 passed / 8 skipped**(26→8)。
`npm run typecheck` / `npm run lint` / `npm run format:check` / `npm run check:all` → 成功。

### 2026-12-06 実装(第2段: WP053 CLI の skip 8件の復帰)

**完了**:

- `run-search-static.mjs` の承認検証を `assertStaticInputs({ rootDir, approval })` として
  パラメータ化した(既定は `STATIC_APPROVAL` = 失われた旧承認)。承認の内容に依存せず
  **検証ロジックそのもの**を検査できるようにするため。
- `executeSearchStatic` は `dependencies.assertInputs` と `dependencies.corpusSha256` を
  受け取れるようにした(既定は production の承認と固定 corpus)。
- `tests/unit/performance-search-static-cli.test.ts` の **skip 8件を解除**した。
  - 8件: 承認を合成データへ差し替え、corpus 不一致・cleanup・definition 束縛・
    API start 禁止・エラー秘匿・SIGTERM・route ハッシュを固定する。
  - 失われた承認に依存していた `vi.mock('node:fs')` を削除し、**承認検証そのものの検査**
    (7件: 承認どおり通る / 入力・rules・source・evidence の改変を拒否 / 除外ディレクトリ /
    source 12件)へ置き換えた。
- `check:skips` → **skip 0件**(DEC-009 の26件すべて解消)。

**検証**: `npx vitest run tests/unit` → 128 files / **5025 passed / 0 skipped**。
`npm run typecheck` / `npm run lint` / `npm run format:check` / `npm run check:all` → 成功。

### 2026-12-06 実装(第3段: WP053 の承認入力の再作成と実測)

**完了**:

- `tools/performance/build-search-static-approval.mjs` を追加した。現行コミットから
  corpus(32 documents / 32 keywords / 10 additionalPairs)・12 sources・rules・evidence 在庫を
  **決定的に**生成し、`evidence/WP-P2-PERF-060/20261206-approval/` に置く。
- `run-search-static.mjs` の `corpusPath` / `corpusSha256` / `STATIC_APPROVAL` を新しい承認へ向けた。
  承認ディレクトリを evidence 在庫の除外に加え、承認の生成物が自分自身を無効にしないようにした。
- `SEARCH_STATIC_BASIS.approved` を **true** にした(PO 承認済み)。承認が無い場合に止まる経路は
  `assertSearchStaticBasis(source, basis)` の差し替えで検査として残している。
- **実測**: 新しい承認で静的証明を通した。
  ```text
  search-static: valid=true; cleanup=true; adoption=false
  corpus: matrix 1,024 / additional 10 / boundary 5
  native 57 / boundaries 8 / plans 5 / read-only contexts 19
  ```
- 承認記録: `evidence/WP-P2-PERF-060/20261206-approval/README.md`(生成物のハッシュと実測結果)。

**Codex レビュー対応(2026-12-06)**:

- `search-prefix-analysis.mjs` は「047(作業)は2文・048(prefix)は1文」という**歴史的な差**を
  前提に比較していた。基準を現行コミットへ取り直した結果、両者は同じ fixture を指すため、
  この比較は成立しない。空の証明を返さず `LEGACY_PREFIX_BASELINE_UNAVAILABLE` で**止める**
  ようにした(historical な prefix 比較は再現できない — §5 の範囲)。
- 実行レポートはハーネスの出力先制約(`evidence/WP-P2-PERF-053/<run>`)から
  `evidence/WP-P2-PERF-060/20261206-approval/run/` へ写した(§4 の範囲に収めるため)。

**§7 Acceptance Criteria**: 1〜4 を満たした(下表)。

**残り**: なし。

