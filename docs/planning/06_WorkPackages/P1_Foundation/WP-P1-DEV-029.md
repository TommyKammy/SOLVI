---
project: SOLVI
doc_id: "WP-P1-DEV-029"
title: "Fit & Gap是正バッチ2の起票範囲を承認する"
category: "06_WorkPackages"
type: "workpackage"
status: "baseline"
version: "0.1.0"
created: "2026-12-05"
updated: "2026-12-05"
owner: "SOLVI Product Team"
tags: ["workpackage", "p1", "governance"]
source_of_truth: true
implementation_status: "not-started"
story_points: 3
risk: "low"
workstream: "DEV"
phase: "P1"
requirement_ids: ["NFR-MNT-001"]
depends_on: ["WP-P1-DEV-026"]
aliases: ["WP-P1-DEV-029"]
---

# WP-P1-DEV-029: Fit & Gap是正バッチ2の起票範囲を承認する

| 項目 | 値 |
|---|---|
| Phase | P1 |
| Workstream | DEV |
| Risk | low |
| Story Points | 3 |
| Suggested Owner | Tech Lead |
| Parallelizable | No(計画文書のみを扱う) |
| Gate | Gate 1 |

## 1. Purpose

Fit & Gap 是正の第2バッチとして、**拒否監査の書き込み失敗が無音になる欠陥**(OBS-02 / DAT-03)を直すWPを1本起票する。

バッチ1([[WP-P1-DEV-026]])で定めた規則をそのまま使う。

- 計画文書の変更は、それを許可したWPの §4 の中で行う。
- 「WPの起票」を成果物とするWPを1バッチに1本だけ置き、そのPRにはWPノートの追加だけを含める。
- 実装は起票されたWPが自分のブランチとPRを持つ。

本WPは実装を行わない。

### なぜこの項目を次にするか

1. **本番の観測性に直結する。** 生産経路の `PoolDenialRecorder` に `onError` が渡っておらず(`services/api/src/main.ts:137`)、拒否監査の書き込み失敗がログにもメトリクスにも残らない。`auth.login.denied` / `authz.access.denied` は Gate 1 の必須監査である。
2. **性能再現ガードと衝突しない。** チケットの一覧検索(`ticket-query.ts`)に触れないため、保留中の [[WP-P1-SEC-028]] のブロッカー(WP-P2-PERF-049 のソースピン)と独立に進められる。
3. **小さい。** 例外の握り方と観測の追加であり、認可の意味論を変えない。失敗時の意味論(拒否を失敗させるか)は別途ADRで決める。

## 2. Requirement IDs

`NFR-MNT-001`

## 3. Dependencies

[[WP-P1-DEV-026]](バッチ1の規則。Review)

## 4. Scope / Allowed Paths

- `docs/planning/06_WorkPackages/P1_Foundation/`
- `docs/planning/06_WorkPackages/06.0_WorkPackage_Register.md`
- `docs/planning/06_WorkPackages/06.1_Dependency_Map.md`
- `docs/planning/03_Requirements/03.18_Requirements_Traceability_Matrix.md`
- `docs/planning/MANIFEST.md`
- `evidence/WP-P1-DEV-029/`

## 5. Out of Scope

- [[WP-P1-AUD-030]] の実装(コード・テストの変更)。
- 拒否監査の失敗時にリクエストを失敗させるか、durable retry するかの決定(ADR。[[WP-P1-AUD-030]] §5)。
- 監査イベントのスキーマ変更、保持期限、外部アンカー。
- 外部標準の採用判断、Project Profile の登録。

## 6. Deliverables

- `WP-P1-AUD-030.md`(§1〜§13)。
- `06.0_WorkPackage_Register.md` への2行(本WPと AUD-030)の追加と集計更新。
- `06.1_Dependency_Map.md` への依存辺の追加。
- `03.18_Requirements_Traceability_Matrix.md` の `NFR-MNT-001`、`AUD-001`、`NFR-SEC-003` の WP 列更新。
- `MANIFEST.md` の再生成。

## 7. Acceptance Criteria

- [ ] `WP-P1-AUD-030` が `status: baseline` で存在し、§4 の見出しが `## 4. Scope / Allowed Paths` に一致する
- [ ] `npm run check:paths` が成功する
- [ ] `npm run check:workpackages` が成功する
- [ ] `npm run check:traceability` が成功する
- [ ] 本PRの差分が `docs/planning/` と `evidence/WP-P1-DEV-029/` の外に出ていない
- [ ] 1 WP = 1 branch = 1 PR になっている

## 8. Verification and Evidence

- 実行コマンドと結果を §13 に貼る。
- Evidence: `evidence/WP-P1-DEV-029/<YYYYMMDD-HHMM>/`。

## 9. Security and Audit

- 本WPは計画文書のみを変更する。コード・設定・権限・秘密・ネットワークへの影響は**なし**。
- 起票する [[WP-P1-AUD-030]] は監査経路に触れるため、実施時に人間のレビューを要する(AGENTS.md §1.16「監査」)。

## 10. Rollback / 失敗時の扱い

- PR を revert する。計画文書のみで、データ・Migration・稼働中サービスへの影響はない。
- 起票したWPが不要なら、削除せず `status: superseded` にする。

## 11. Codex app Prompt

- 読む正本: 本WP、[[WP-P1-DEV-026]]、`docs/planning/AGENTS.md`、`services/api/src/common/audit/denial-recorder.ts`、`services/api/src/main.ts`。
- 手順:
  1. AUD-030 の本文を、現行コードの該当行(denial-recorder.ts の catch、main.ts の生成箇所)を含めて書く。
  2. 台帳・依存マップ・RTM を更新する。
  3. `check:paths` / `check:workpackages` / `check:traceability` を実行し、結果を §13 に貼る。
- やってはいけないこと:
  - 本PRに実装コードを含めること。
  - AUD-030 の §4 に、実在しないパスを書くこと。
  - 拒否監査の失敗時の意味論を、このWPで決めること。

## 12. Definition of Done

- [ ] §7 をすべて満たす
- [ ] §13 に実行コマンドと結果、変更ファイル、未解決事項を記録
- [ ] Migration は無いこと、rollback が PR revert であることを明記

## 13. Execution Log

| Date | Actor | Commit/PR | Result | Evidence | Notes |
|---|---|---|---|---|---|
| 2026-12-05 | lead (DeepSeek Harness) | (ローカルコミット) | Review | `evidence/WP-P1-DEV-029/20261205-1647/README.md` | 下記 |

### 2026-12-05 起票(Review 待ち)

**変更ファイル**: `WP-P1-DEV-029.md`、`WP-P1-AUD-030.md`(新規2件)、`06.0_WorkPackage_Register.md`(2行追加・集計更新)、`06.1_Dependency_Map.md`(依存辺3本)、`03.18_Requirements_Traceability_Matrix.md`(3行)、`MANIFEST.md`(再生成)。

**Migration**: なし。rollback は PR の revert。

**検証**: `node tools/check_allowed_paths.mjs` exit 0(111 WP / 1217 paths / 14 exemptions)、`node tools/check_workpackages.mjs` exit 0、`node tools/check_traceability.mjs` exit 0。

**セキュリティ影響**: なし(計画文書のみ)。

**未解決事項**: 拒否監査失敗時の意味論は ADR 未決(WP-P1-AUD-030 §5)。
