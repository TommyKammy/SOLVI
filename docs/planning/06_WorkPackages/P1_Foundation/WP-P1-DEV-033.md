---
project: SOLVI
doc_id: "WP-P1-DEV-033"
title: "Fit & Gap是正バッチ4として添付整合のADR草案を起こす"
category: "06_WorkPackages"
type: "workpackage"
status: "baseline"
version: "0.1.0"
created: "2026-12-05"
updated: "2026-12-05"
owner: "SOLVI Product Team"
tags: ["workpackage", "p1", "governance", "security"]
source_of_truth: true
implementation_status: "not-started"
story_points: 3
risk: "low"
workstream: "DEV"
phase: "P1"
requirement_ids: ["NFR-MNT-001"]
depends_on: ["WP-P1-DEV-031"]
aliases: ["WP-P1-DEV-033"]
---

# WP-P1-DEV-033: Fit & Gap是正バッチ4として添付整合のADR草案を起こす

| 項目 | 値 |
|---|---|
| Phase | P1 |
| Workstream | DEV |
| Risk | low |
| Story Points | 3 |
| Suggested Owner | Security Reviewer |
| Parallelizable | No(計画文書のみを扱う) |
| Gate | Gate 1 |

## 1. Purpose

Fit & Gap 是正の第4バッチとして、**SEC-12(検査済みbytesと配送bytesの一致)を満たすための ADR 草案**を起こす。

バッチ1〜3で、コードで直せるものは直し、検証できるものは実行した。残る P0 のうち SEC-12 は「どの構成で保証するか」を決めずに実装できないため、**ADR が先**になる。ADR は proposed で起票し、Product Owner と Security Reviewer の承認を待つ。本WPは承認まで進めない。

- 実装は行わない。承認後に実装WPを起票する(バッチ5)。
- ADR の決定内容を、このWPで決めない。草案を書き、レビューに載せるまでが範囲である。

## 2. Requirement IDs

`NFR-MNT-001`

## 3. Dependencies

[[WP-P1-DEV-031]](バッチ3の規則。Review)、[[WP-P1-CI-032]](検証ゲート。Review — SEC-12 の欠陥が未検出であることの証跡)

前提: [[ADR-0010_S3_Compatible_Attachments]] が accepted。ADR-0010 の決定(本体はObject Storage、署名付きURL、スキャン完了まで配布しない)は変更しない。

## 4. Scope / Allowed Paths

- `docs/planning/07_ADR/`
- `docs/planning/07_ADR/07.0_ADR_Index.md`
- `docs/planning/06_WorkPackages/P1_Foundation/`
- `docs/planning/06_WorkPackages/06.0_WorkPackage_Register.md`
- `docs/planning/06_WorkPackages/06.1_Dependency_Map.md`
- `docs/planning/03_Requirements/03.18_Requirements_Traceability_Matrix.md`
- `docs/planning/MANIFEST.md`
- `evidence/WP-P1-DEV-033/`

## 5. Out of Scope

- ADR の承認判断(Product Owner + Security Reviewer)。
- 実装(スキーマ、スキャナ、アップロード/ダウンロード、バックフィル、監査イベント)。
- 02.14 Threat Model と 02.17 Audit Event Catalog の更新(ADR 承認後の実装WPで行う)。
- S6(DAT-04 通知の照合)の ADR。別バッチで扱う。

## 6. Deliverables

- `07_ADR/ADR-0031_Attachment_Integrity_and_Quarantine.md`(status: proposed、§Status〜§Follow-up を満たす)。
- `07.0_ADR_Index.md` への行追加。
- `06.0_WorkPackage_Register.md` への本WPの追加と集計更新。
- `06.1_Dependency_Map.md` への依存辺。
- `03.18_Requirements_Traceability_Matrix.md` の `NFR-MNT-001` の WP 列更新。
- `MANIFEST.md` の再生成。
- `evidence/WP-P1-DEV-033/<YYYYMMDD-HHMM>/README.md`。

## 7. Acceptance Criteria

- [ ] ADR-0031 が status: proposed で存在し、Context / Decision / Consequences(得られるもの・受け入れるコスト)/ Rejected Alternatives / Security Impact / Operational Impact / Migration Impact / Follow-up を持つ
- [ ] Decision に、実装者が迷わない具体性がある(鍵の分離、ハッシュ取得の位置、TTL、既存データの扱い、監査)
- [ ] 現行実装の事実(コードの該当箇所・TTL・checksum未使用)が Context に書かれている
- [ ] [[ADR-0010_S3_Compatible_Attachments]] を書き換えず、関連として参照している
- [ ] `07.0_ADR_Index.md` に ADR-0031 行が追加され、Status が proposed・日付が未承認として表現されている
- [ ] `npm run check:paths` / `check:workpackages` / `check:traceability` が成功する
- [ ] 本PRの差分が `docs/planning/` と `evidence/WP-P1-DEV-033/` の外に出ていない
- [ ] コード・Migration・CI 設定の差分が**無い**

## 8. Verification and Evidence

- 実行: `node tools/check_allowed_paths.mjs`、`node tools/check_workpackages.mjs`、`node tools/check_traceability.mjs`。
- Evidence: `evidence/WP-P1-DEV-033/<YYYYMMDD-HHMM>/README.md`(実行コマンド・結果・ADR の要旨)。

## 9. Security and Audit

- 本WPは計画文書のみを変更する。コード・設定・権限・秘密・ネットワークへの影響は**なし**。
- ADR 草案はセキュリティ決定を含むため、Product Owner + Security Reviewer の承認が必要。**承認まで実装しない。**

## 10. Rollback / 失敗時の扱い

- PR を revert する。計画文書のみ。
- ADR が却下された場合は、却下理由を Status に追記して状態を明示する(後継ADRの要否は PO が決める)。

## 11. Codex app Prompt

- 読む正本: 本WP、[[ADR-0010_S3_Compatible_Attachments]]、[[02.14_Threat_Model]]、`services/api/src/modules/ticket/collaboration.service.ts`、`packages/shared/src/storage/object-storage.ts`、`db/migrations/0005_ticket_comment_attachment.sql`、`docs/planning/09_Templates/09.1_ADR_Template.md`。
- 手順:
  1. 現行実装の事実をコード行つきで Context に書く。
  2. 構成の選択肢を2つ以上比較し、Rejected Alternatives に却下理由を書く。
  3. Decision を実装可能な粒度で書く(TTL、鍵の分離、ハッシュの取得位置、既存データ、監査)。
  4. ADR Index と台帳を更新し、検査を実行する。
- やってはいけないこと:
  - ADR-0010 を編集して決定を変えること。
  - 承認前に実装を始めること。
  - 外部API(S3)の仕様を推測で断定すること。確認できない点は Follow-up に残す。

## 12. Definition of Done

- [ ] §7 をすべて満たす
- [ ] ADR-0031 がレビュー可能な状態(proposed)で、§13 に実行結果と未解決事項(承認待ち)を記録
- [ ] コード差分が無いこと

## 13. Execution Log

| Date | Actor | Commit/PR | Result | Evidence | Notes |
|---|---|---|---|---|---|
| 2026-12-05 | lead (DeepSeek Harness) | (ローカルコミット) | Review | `evidence/WP-P1-DEV-033/20261205-1713/README.md` | ADR-0031 草案を起票。承認待ち |

### 2026-12-05 ADR草案の起票(Review 待ち)

**変更ファイル**: ADR-0031(新規)、ADR Index(proposed 行とトピック表)、本WP、台帳、依存マップ、RTM、MANIFEST。

**Migration**: なし。rollback は PR の revert。

**検証**: `check:paths` / `check:traceability` / `check:workpackages` いずれも exit 0。

**セキュリティ影響**: なし(計画文書のみ)。ADR の承認まで実装しない。

**未解決事項**: ~~ADR-0031 の承認~~ → **2026-12-05 承認済み**(Product Owner)。既存添付の配信停止も承認された。実装WPはバッチ5で起票する。
