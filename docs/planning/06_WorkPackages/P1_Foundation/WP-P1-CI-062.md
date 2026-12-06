---
project: SOLVI
doc_id: "WP-P1-CI-062"
title: "E2E フローを分類し、緑のフローを CI で実行する"
category: "06_WorkPackages"
type: "workpackage"
status: "baseline"
version: "0.1.0"
created: "2026-12-06"
updated: "2026-12-06"
owner: "SOLVI Product Team"
tags: ["workpackage", "p1", "ci", "e2e", "verification"]
source_of_truth: true
implementation_status: "in-progress"
story_points: 5
risk: "medium"
workstream: "CI"
phase: "P1"
requirement_ids: ["NFR-MNT-001"]
depends_on: ["WP-P1-CI-006", "WP-P1-CI-061"]
aliases: ["WP-P1-CI-062"]
---

# WP-P1-CI-062: E2E フローを分類し、緑のフローを CI で実行する

| 項目 | 値 |
|---|---|
| Phase | P1 |
| Workstream | CI |
| Risk | medium |
| Story Points | 5 |
| Suggested Owner | Tech Lead |
| Parallelizable | No(実スタックを使う) |
| Gate | Gate 1 |

## 1. Purpose

[[WP-P1-CI-061]] は E2E を CI に配線せず、**実測だけ**を残した。本WPはその続きである。

- 13本のフローを**新しいDBで1本ずつ実測**し、通るもの/通らないものを分類する。
- 通るものを CI の `e2e` ジョブに入れる。
- 通らないものは**理由と再開条件**を記録し、黙って除外しない。

## 2. Requirement IDs

`NFR-MNT-001`

## 3. Dependencies

[[WP-P1-CI-006]](Done)、[[WP-P1-CI-061]](Done)、[[WP-P1-CI-062]] の前提: DB/API/Web/Worker を起動できること

## 4. Scope / Allowed Paths

- `.github/workflows/ci.yml`
- `tools/e2e/`(分類で判明した**検査側の欠陥**を直す場合のみ)
- `docs/planning/06_WorkPackages/06.0_WorkPackage_Register.md`
- `docs/planning/03_Requirements/03.18_Requirements_Traceability_Matrix.md`
- `docs/planning/06_WorkPackages/P1_Foundation/WP-P1-CI-062.md`
- `docs/planning/MANIFEST.md`
- `evidence/WP-P1-CI-062/`

## 5. Out of Scope

- **製品コード(`apps/`、`services/`、`packages/`)の変更。** 分類で製品の欠落が見つかった場合は、
  このWPで直さず**後続WPとして起票**する。
- 隔離UIハーネス(履歴コミット `e60131f` を抽出する4本)の再建。履歴が失われており(DEC-009 と同じ扱い)、
  別WPの判断が必要。
- ClamAV を要する `attachment_flow` の実行(§13 に理由と再開条件)。
- フローの**新規追加**。

## 6. Deliverables

1. `.github/workflows/ci.yml` に `e2e` ジョブを追加し、**実測で緑の3本**を順に実行する。
   - 失敗すればジョブを落とす(`continue-on-error` を使わない)。
2. 除外した10本それぞれについて、**理由**と**再開条件**をワークフローのコメントと §13 に記録する。
3. 実測(全12本の OK/NG と分類)を Evidence に残す。

## 7. Acceptance Criteria

- [ ] `ci.yml` に `e2e` ジョブがあり、PR で実行される
- [ ] 緑の3本(`audit_export_flow` / `group_flow` / `relation_flow`)を順に実行し、1本でも失敗すればジョブが落ちる
- [ ] 除外した各フローに理由と再開条件がある(黙って除外しない)
- [ ] 全13本の実測結果が Evidence にある
- [ ] ローカルで同じ手順を再現して実行した Evidence がある

## 8. Verification and Evidence

- 新しいDBで1本ずつ実行(リセット → migrate/seed → 実行)
- 3本を連続実行して全て緑
- CI の `e2e` ジョブ

Evidence: `evidence/WP-P1-CI-062/<YYYYMMDD-HHMM>/`

## 9. Security and Audit

- CI 専用の使い捨て資格情報と合成データのみ。Secret を追加しない。
- 認可・RLS・監査の変更は無い。

## 10. Rollback

ワークフローとフロー検査の revert で戻る。製品コード・スキーマは変えない。

## 11. References

[[WP-P1-CI-061]] / [[04.23_Wiring_Verification]] / [[DEC-009]]

## 12. Definition of Done

- [ ] §7 をすべて満たす
- [ ] §8 の Evidence を保存した
- [ ] WP台帳・RTM・MANIFEST を更新した
- [ ] Execution Log へ追記した

## 13. Execution Log

| Date | Actor | Commit/PR | Result | Evidence | Notes |
|---|---|---|---|---|---|
| 2026-12-06 | lead (DeepSeek Harness) | (本ブランチ、未マージ) | In progress | `evidence/WP-P1-CI-062/` | PO 承認「(A) E2E フローの分類と修復」で起票 |

### 2026-12-06 実装(分類と CI 配線)

**完了**:

- 13本を**1本ごとに DB を作り直して**実測した。
- 緑は3本: `audit_export_flow`(16/0) / `group_flow`(27/0) / `relation_flow`(32/0)。
  3本を連続実行しても全て緑。
- `ci.yml` に `e2e` ジョブを追加し、**この3本だけ**を順に実行する(1本でも失敗すれば落とす)。
- 除外10本は**理由と再開条件**をワークフローのコメントと本節に記録した(黙って除外しない)。

**分類(要約)**:

- `portal` / `conversation` / `leaver` の9 NG は**検査側の限界**。`fetch` ではクライアント描画後の
  UI を見られない(ラベル自体は実装済み。`二重承認` は API のエラーメッセージで操作後にしか出ない)。
- `attachment` は環境(ClamAV + worker)。
- `knowledge_search` は要調査(`KNOWLEDGE_UI_RUN_FAILED`)。
- 隔離UI 4本は履歴コミット `e60131f` を抽出するため実行不能(DEC-009 と同じ扱い)。
- `ui_state` は `docker stop` を使うため別ジョブ。

**検証**: `ruby -ryaml -e YAML.load_file(".github/workflows/ci.yml")` → jobs 8個(e2e を含む)。
ローカル実測は `evidence/WP-P1-CI-062/20261206-0950/README.md`。

**セキュリティ影響**: なし。**未解決**: 除外10本(再開条件は上記と Evidence)。
