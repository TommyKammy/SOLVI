---
project: SOLVI
doc_id: "WP-P1-DEV-031"
title: "Fit & Gap是正バッチ3の起票範囲を承認する"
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
depends_on: ["WP-P1-DEV-029"]
aliases: ["WP-P1-DEV-031"]
---

# WP-P1-DEV-031: Fit & Gap是正バッチ3の起票範囲を承認する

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

Fit & Gap 是正の第3バッチとして、**未実行のまま残っている検証を実行し、判定するWP**を1本起票する。

バッチ1・2([[WP-P1-DEV-026]]、[[WP-P1-DEV-029]])で定めた規則をそのまま使う。

- 計画文書の変更は、それを許可したWPの §4 の中で行う。
- 「WPの起票」を成果物とするWPを1バッチに1本だけ置き、そのPRにはWPノートの追加だけを含める。
- 実装は起票されたWPが自分のブランチとPRを持つ。

本WPは実装も検証も行わない。

### なぜこの項目を次にするか

1. Fit & Gap 評価で **MUST 37件のうち10件が Needs Validation**(実装はあるが検証の証跡が無い)であり、DB 依存スイート(`test:security`、`check:rls`)と docker スタックが未実行のままである。
2. 保留中の [[WP-P1-SEC-028]] は、単体テストの衝突(性能再現ガード)とは別に、**DB 依存のセキュリティテスト2本が未実行**である。ここで実行できれば、残るブロッカーが性能再現ガードだけに絞られる。
3. 実装を伴わない作業として独立させられる。検証で見つかった欠陥は、このWPで直さず**新しいWPとして起票**する(スコープを膨らませない)。

## 2. Requirement IDs

`NFR-MNT-001`

## 3. Dependencies

[[WP-P1-DEV-029]](バッチ2の規則。Review)、[[WP-P1-CI-006]](CI Quality Gate。Done)

## 4. Scope / Allowed Paths

- `docs/planning/06_WorkPackages/P1_Foundation/`
- `docs/planning/06_WorkPackages/06.0_WorkPackage_Register.md`
- `docs/planning/06_WorkPackages/06.1_Dependency_Map.md`
- `docs/planning/03_Requirements/03.18_Requirements_Traceability_Matrix.md`
- `docs/planning/MANIFEST.md`
- `evidence/WP-P1-DEV-031/`

## 5. Out of Scope

- [[WP-P1-CI-032]] の検証の実行(コンテナ起動・テスト実行)。
- 検証で見つかった欠陥の修正(別WPとして起票する)。
- 性能再現ガードの再基準化(WP-P2-PERF-060 の領域)。
- 外部標準の採用判断、Project Profile の登録。

## 6. Deliverables

- `WP-P1-CI-032.md`(§1〜§13)。
- `06.0_WorkPackage_Register.md` への2行(本WPと CI-032)の追加と集計更新。
- `06.1_Dependency_Map.md` への依存辺の追加。
- `03.18_Requirements_Traceability_Matrix.md` の `NFR-MNT-001` の WP 列更新。
- `MANIFEST.md` の再生成。

## 7. Acceptance Criteria

- [ ] `WP-P1-CI-032` が `status: baseline` で存在し、§4 の見出しが `## 4. Scope / Allowed Paths` に一致する
- [ ] `npm run check:paths` が成功する
- [ ] `npm run check:workpackages` が成功する
- [ ] `npm run check:traceability` が成功する
- [ ] 本PRの差分が `docs/planning/` と `evidence/WP-P1-DEV-031/` の外に出ていない

## 8. Verification and Evidence

- 実行コマンドと結果を §13 に貼る。
- Evidence: `evidence/WP-P1-DEV-031/<YYYYMMDD-HHMM>/`。

## 9. Security and Audit

- 本WPは計画文書のみを変更する。コード・設定・権限・秘密・ネットワークへの影響は**なし**。
- 起票する [[WP-P1-CI-032]] はローカルの使い捨て DB と合成データだけを使う(本番資格情報・実PIIを持ち込まない)。

## 10. Rollback / 失敗時の扱い

- PR を revert する。計画文書のみで、データ・Migration・稼働中サービスへの影響はない。

## 11. Codex app Prompt

- 読む正本: 本WP、[[WP-P1-DEV-026]]、[[WP-P1-DEV-029]]、`docs/planning/AGENTS.md`、`.github/workflows/ci.yml` の database ジョブ。
- 手順:
  1. CI-032 の本文に、実行するコマンド・環境・使い捨て DB の作り方・判定の記録方法を書く。
  2. 台帳・依存マップ・RTM を更新する。
  3. `check:paths` / `check:workpackages` / `check:traceability` を実行し、結果を §13 に貼る。
- やってはいけないこと:
  - 本PRに検証の実行結果(evidence)を含めること。evidence は CI-032 のブランチで作る。
  - 検証で見つかった欠陥の修正を、このWPの範囲に含めること。

## 12. Definition of Done

- [ ] §7 をすべて満たす
- [ ] §13 に実行コマンドと結果、変更ファイル、未解決事項を記録

## 13. Execution Log

| Date | Actor | Commit/PR | Result | Evidence | Notes |
|---|---|---|---|---|---|
| 2026-12-05 | lead (DeepSeek Harness) | (ローカルコミット) | Review | `evidence/WP-P1-DEV-031/20261205-1656/README.md` | 下記 |

### 2026-12-05 起票(Review 待ち)

**変更ファイル**: `WP-P1-DEV-031.md`、`WP-P1-CI-032.md`(新規2件)、台帳(2行追加・集計更新)、依存マップ(3本)、RTM(1行)、MANIFEST(再生成)。

**Migration**: なし。

**検証**: `check:paths` / `check:workpackages` / `check:traceability` いずれも exit 0。

**セキュリティ影響**: なし(計画文書のみ)。

**未解決事項**: 検証の実行は CI-032 のブランチで行う。
