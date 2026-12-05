---
project: SOLVI
doc_id: "WP-P1-DEV-026"
title: "Fit & Gap是正バッチ1の起票範囲を承認する"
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
depends_on: ["WP-P0-DEV-005"]
aliases: ["WP-P1-DEV-026"]
---

# WP-P1-DEV-026: Fit & Gap是正バッチ1の起票範囲を承認する

| 項目 | 値 |
|---|---|
| Phase | P1 |
| Workstream | DEV |
| Risk | low |
| Story Points | 3 |
| Suggested Owner | Tech Lead |
| Parallelizable | No(計画文書のみを扱う。他WPの起票と同時に進めない) |
| Gate | Gate 1 |

## 1. Purpose

Fit & Gap 評価(2026-12-05)で、SOLVI自身の accepted な規約・ADR に対する違反が2件、優先して直すべき状態にあると判明した。本WPは**その2件を実装するためのWPを起票し、計画文書の変更を本WP 1本に限定する**。

WPを起票するためにWPを起票する、という再帰を作らないための規則をここで定める。

- 計画文書の変更は、必ずその変更を許可したWPの §4 Allowed Paths の中で行う。
- 「WPの起票」自体を成果物とするWPを1バッチにつき1本だけ置き、**そのWPのPRにWPノートの追加だけを含める**(実装コードを含めない)。
- 実装は、起票されたWPがそれぞれ自分のブランチとPRを持つ(AGENTS.md §1.11)。

本WPが起票するのは次の2件である。

1. [[WP-P1-CI-027]] — Allowed Paths 検査が差分を見ず、baseline 106件のうち14件を無言で検査対象外にしている状態を直す(AGENTS.md §2.3 の scope 統制が実効を持たない)。
2. [[WP-P1-SEC-028]] — 組織切替が許可されている `platform_auditor` が、チケット一覧では組織全件を見られ、詳細では404になる不整合を、fail closed 側へ揃える(NFR-SEC-001)。

本WPは**実装を行わない**。コードとCIの変更は上記2WPで行う。

## 2. Requirement IDs

`NFR-MNT-001`

## 3. Dependencies

[[WP-P0-DEV-005]](Repository・AGENTS・Issue規約。Done)

前提: 本WPの2件は fit & gap 評価の結果であり、評価の入力は `docs/planning/` の baseline/accepted 文書と現行コードである。外部標準(Composable Architecture Standard v0.1)の採否は本バッチの前提にしない(採否が決まるまで、標準由来の要求を本バッチの根拠にしない)。

## 4. Scope / Allowed Paths

- `docs/planning/06_WorkPackages/P1_Foundation/`
- `docs/planning/06_WorkPackages/06.0_WorkPackage_Register.md`
- `docs/planning/06_WorkPackages/06.1_Dependency_Map.md`
- `docs/planning/03_Requirements/03.18_Requirements_Traceability_Matrix.md`
- `docs/planning/MANIFEST.md`
- `evidence/WP-P1-DEV-026/`

## 5. Out of Scope

- [[WP-P1-CI-027]] と [[WP-P1-SEC-028]] の実装(コード・CI・テストの変更)。
- 外部標準の採用判断(ADR/status の付与)、Project Profile の登録。
- `02.6`/`02.7`/`02.8`、`04.13`〜`04.20` の status 変更。
- 既存WPの本文の書き換え。**過去のWPの §4 を推測で補完しない**(§5 の理由は [[WP-P1-CI-027]] §5 に書く)。

## 6. Deliverables

- `WP-P1-CI-027.md` と `WP-P1-SEC-028.md`(各WPの §1〜§13 を満たす)。
- `06.0_WorkPackage_Register.md` への3行(本WPと上記2WP)の追加と集計の更新。
- `06.1_Dependency_Map.md` への依存辺の追加。
- `03.18_Requirements_Traceability_Matrix.md` の該当要求行へのWPリンク追加(`NFR-MNT-001`、`NFR-SEC-001`、`NFR-SEC-002`)。
- `MANIFEST.md` の再生成。

## 7. Acceptance Criteria

- [ ] `WP-P1-CI-027` と `WP-P1-SEC-028` が `status: baseline` で存在し、§4 の見出しが `## 4. Scope / Allowed Paths` に一致する
- [ ] 両WPの §4 のパスが、実装時に必要とするファイル/ディレクトリをすべて含む(不足があれば実装前に気づける)
- [ ] `npm run check:paths` が成功する
- [ ] `npm run check:workpackages` が成功する(台帳・frontmatter・集計が一致)
- [ ] `npm run check:traceability` が成功する
- [ ] 本PRの差分が `docs/planning/` と `evidence/WP-P1-DEV-026/` の外に出ていない
- [ ] 1 WP = 1 branch = 1 PR になっている(他WPの変更を含まない)

## 8. Verification and Evidence

- 実行コマンドと結果を §13 に貼る。
- Evidence: `evidence/WP-P1-DEV-026/<YYYYMMDD-HHMM>/README.md`(コマンド、環境、commit SHA、結果、日時)。

## 9. Security and Audit

- 本WPは計画文書のみを変更する。コード・設定・権限・秘密・ネットワークへの影響は**なし**。
- 本WPが起票する [[WP-P1-SEC-028]] は認可の変更を含むため、実施時に人間のセキュリティレビューを要する(AGENTS.md §1.16)。

## 10. Rollback / 失敗時の扱い

- 本WPのPRを revert する。計画文書のみであり、データ・Migration・稼働中のサービスへの影響はない。
- 起票したWPが不要と判明した場合は、WPノートを削除せず `status: superseded` とし、理由を §13 に残す。

## 11. Codex app Prompt

- 読む正本: 本WP、[[WP-P0-DEV-005]]、`docs/planning/AGENTS.md`、[[06.0_WorkPackage_Register]]、[[06.1_Dependency_Map]]。
- 手順:
  1. 起票する2WPの本文を、Fit & Gap の指摘(コードの該当箇所と再現条件)を含めて書く。推測で要求を増やさない。
  2. 台帳と依存マップと RTM を更新する。
  3. `check:paths` / `check:workpackages` / `check:traceability` を実行し、結果を §13 に貼る。
- やってはいけないこと:
  - 本PRに実装コードを含めること。
  - 起票するWPの §4 に、実在しないパスや推測したパスを書くこと。
  - 既存WPの §4 を、証跡なしに書き換えること。
  - 外部標準を根拠に要求を追加すること(採否未決のため)。

## 12. Definition of Done

- [ ] §7 をすべて満たす
- [ ] §13 に実行コマンドと結果、変更ファイル、未解決事項を記録した
- [ ] Migration は無いこと、rollback が PR revert であることを明記した
- [ ] 未解決の Critical/High がない

## 13. Execution Log

| Date | Actor | Commit/PR | Result | Evidence | Notes |
|---|---|---|---|---|---|
| 2026-12-05 | lead (DeepSeek Harness) | (ローカルコミット) | Review | `evidence/WP-P1-DEV-026/20261205-1608/README.md` | 下記 |

### 2026-12-05 起票（Review 待ち）

**変更ファイル**: `WP-P1-DEV-026.md`、`WP-P1-CI-027.md`、`WP-P1-SEC-028.md`(新規3件)、`06.0_WorkPackage_Register.md`(3行追加・集計更新)、`06.1_Dependency_Map.md`(依存辺6本)、`03.18_Requirements_Traceability_Matrix.md`(WP列3行)、`MANIFEST.md`(再生成)。

**Migration**: なし。rollback は PR の revert。

**検証**: `node tools/check_allowed_paths.mjs` exit 0(109 WP / 1205 paths)、`node tools/check_workpackages.mjs` exit 0(147 WP / 978pt)、`node tools/check_traceability.mjs` exit 0。最初の traceability 実行は「片側だけの主張」4件で失敗し、RTM を更新して解消した。

**セキュリティ影響**: なし(計画文書のみ)。起票した [[WP-P1-SEC-028]] は実装時に人間のレビューを要する。

**未解決事項**: 外部標準の採否は未決。叙述調14件の §4 は未補完(期限 2027-03-31、[[WP-P1-CI-027]] で扱う)。
