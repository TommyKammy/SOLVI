---
project: SOLVI
doc_id: "WP-P1-DEV-034"
title: "Fit & Gap是正バッチ5として添付整合の実装WPを起票する"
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
depends_on: ["WP-P1-DEV-033"]
aliases: ["WP-P1-DEV-034"]
---

# WP-P1-DEV-034: Fit & Gap是正バッチ5として添付整合の実装WPを起票する

| 項目 | 値 |
|---|---|
| Phase | P1 |
| Workstream | DEV |
| Risk | low |
| Story Points | 3 |
| Suggested Owner | Security Reviewer |
| Parallelizable | No(計画文書のみを扱う) |
| Gate | 1 |

## 1. Purpose

2026-12-05 に承認された [[ADR-0031_Attachment_Integrity_and_Quarantine]] の決定を実装するため、WPを3本に分けて起票する。

ADR の Follow-up は「実装WPを起票する」とだけ定めており、粒度は決めていない。本WPで、実装可能な単位と順序を固定する。

1. [[WP-P1-SEC-035]] — 検疫鍵と配信鍵の分離(スキーマ、アップロードURLの制約)
2. [[WP-P1-SEC-036]] — スキャナでのハッシュ計算・サイズ照合・配信鍵への昇格・監査イベント
3. [[WP-P1-SEC-037]] — 配信条件の限定、既存添付のバックフィル、checksum の NOT NULL 化

**分割の理由**: 3つは互いに依存するが、変更する層が違う。035 はDBとAPI、036 はWorker、037 は配信条件と移行データである。1本にまとめると、Migration と Worker と配信条件が同じPRに入り、レビューと切り戻しができなくなる。

本WPは実装を行わない。

## 2. Requirement IDs

`NFR-MNT-001`

## 3. Dependencies

[[WP-P1-DEV-033]](ADR-0031 の起票。Review)、[[ADR-0031_Attachment_Integrity_and_Quarantine]](accepted / 2026-12-05)

## 4. Scope / Allowed Paths

- `docs/planning/06_WorkPackages/P1_Foundation/`
- `docs/planning/06_WorkPackages/06.0_WorkPackage_Register.md`
- `docs/planning/06_WorkPackages/06.1_Dependency_Map.md`
- `docs/planning/03_Requirements/03.18_Requirements_Traceability_Matrix.md`
- `docs/planning/MANIFEST.md`
- `evidence/WP-P1-DEV-034/`

## 5. Out of Scope

- 035〜037 の実装。
- ADR-0031 の決定の変更。実装中に決定を変える必要が出たら、ADR を編集せず後継ADRを提案する。
- S6(DAT-04 通知の照合)の ADR。別バッチ。

## 6. Deliverables

- `WP-P1-SEC-035.md`、`WP-P1-SEC-036.md`、`WP-P1-SEC-037.md`(各 §1〜§13)。
- 台帳・依存マップ・RTM・MANIFEST の更新。
- `evidence/WP-P1-DEV-034/<YYYYMMDD-HHMM>/README.md`。

## 7. Acceptance Criteria

- [ ] 3つのWPが `status: baseline` で存在し、§4 の見出しが `## 4. Scope / Allowed Paths` に一致する
- [ ] 各WPの §3 が依存順(035 → 036 → 037)になっており、循環が無い
- [ ] 各WPの §7 に、実行可能な検証(テスト・コマンド)がある
- [ ] 各WPの §5 に「ADR の決定を変えない」ことが書かれている
- [ ] 各WPが Migration・ロールバック・既存データ互換の扱いを明記している
- [ ] `npm run check:paths` / `check:workpackages` / `check:traceability` が成功する
- [ ] 本PRの差分が `docs/planning/` と `evidence/WP-P1-DEV-034/` の外に出ていない

## 8. Verification and Evidence

- 実行: `node tools/check_allowed_paths.mjs`、`node tools/check_workpackages.mjs`、`node tools/check_traceability.mjs`。
- Evidence: `evidence/WP-P1-DEV-034/<YYYYMMDD-HHMM>/README.md`。

## 9. Security and Audit

- 本WPは計画文書のみを変更する。コード・設定・権限・秘密・ネットワークへの影響は**なし**。
- 035〜037 はいずれも添付・監査・認可に関わるため、各実装PRで人間のセキュリティレビューを要する(AGENTS.md §1.16)。

## 10. Rollback / 失敗時の扱い

- PR を revert する。計画文書のみ。
- 実装WPの分割が不適切と判明した場合は、着手前にWPを再分割する(実装後に分割しない)。

## 11. Codex app Prompt

- 読む正本: 本WP、[[ADR-0031_Attachment_Integrity_and_Quarantine]]、[[ADR-0010_S3_Compatible_Attachments]]、`services/worker/src/jobs/scan/attachment-scanner.ts`、`services/api/src/modules/ticket/collaboration.service.ts`、`db/migrations/0005_ticket_comment_attachment.sql`。
- 手順:
  1. 3つのWPを、変更する層(DB/API、Worker、配信条件と移行)で分ける。
  2. 各WPの §7 を、既存テストのどれを更新し、どの新しいテストを足すかまで書く。
  3. 台帳・依存マップ・RTM を更新し、検査を実行する。
- やってはいけないこと:
  - ADR の決定を、実装の都合で書き換えること。
  - 3つを1つのWPにまとめること。

## 12. Definition of Done

- [ ] §7 をすべて満たす
- [ ] 3つのWPがレビュー可能で、依存順が明確
- [ ] §13 に実行結果と未解決事項を記録

## 13. Execution Log

| Date | Actor | Commit/PR | Result | Evidence | Notes |
|---|---|---|---|---|---|
| 2026-12-05 | lead (DeepSeek Harness) | (ローカルコミット) | Review | `evidence/WP-P1-DEV-034/20261205-1813/README.md` | 3つの実装WPを起票 |

### 2026-12-05 起票(Review 待ち)

**変更ファイル**: WP-P1-DEV-034、WP-P1-SEC-035、WP-P1-SEC-036、WP-P1-SEC-037(新規4件)、台帳、依存マップ、RTM、MANIFEST。

**Migration**: なし(実装WPが 0044 / 0045 を持つ)。

**検証**: `check:paths` / `check:traceability` / `check:workpackages` いずれも exit 0。

**セキュリティ影響**: なし(計画文書のみ)。

**未解決事項**: 実装順序は 035 → 036 → 037。SeaweedFS の署名ヘッダー検証は実装時に確認する。
