---
project: SOLVI
doc_id: "WP-P1-CI-064"
title: "ClamAV を CI に追加し、添付の通し確認を配線する"
category: "06_WorkPackages"
type: "workpackage"
status: "baseline"
version: "0.1.0"
created: "2026-12-06"
updated: "2026-12-06"
owner: "SOLVI Product Team"
tags: ["workpackage", "p1", "ci", "e2e", "attachment"]
source_of_truth: true
implementation_status: "in-progress"
story_points: 3
risk: "medium"
workstream: "CI"
phase: "P1"
requirement_ids: ["NFR-MNT-001"]
depends_on: ["WP-P1-CI-006", "WP-P1-CI-062", "WP-P1-CI-063"]
aliases: ["WP-P1-CI-064"]
---

# WP-P1-CI-064: ClamAV を CI に追加し、添付の通し確認を配線する

| 項目 | 値 |
|---|---|
| Phase | P1 |
| Workstream | CI |
| Risk | medium |
| Story Points | 3 |
| Suggested Owner | Tech Lead |
| Parallelizable | No(実スタックを使う) |
| Gate | Gate 1 |

## 1. Purpose

[[WP-P1-CI-062]] は `attachment_flow` を「ClamAV + worker のスキャン完了待ちが必要」として除外した。
未設定の worker は**スキャンを無効**にし、添付は `pending` のまま残る(ダウンロードできない)。
つまり「検疫→スキャン→配信」の経路は CI で一度も通っていない。

本WPは **ClamAV を `e2e` ジョブのサービスに追加**し、添付の通し確認を実行する。
ClamAV のイメージは `database` ジョブと同じ固定 digest を使う(ADR-0018 の使い捨て構成)。

## 2. Requirement IDs

`NFR-MNT-001`

## 3. Dependencies

[[WP-P1-CI-006]](Done)、[[WP-P1-CI-062]](Done)、[[WP-P1-CI-063]](Done)

## 4. Scope / Allowed Paths

- `.github/workflows/ci.yml`
- `docs/planning/06_WorkPackages/06.0_WorkPackage_Register.md`
- `docs/planning/03_Requirements/03.18_Requirements_Traceability_Matrix.md`
- `docs/planning/06_WorkPackages/P1_Foundation/WP-P1-CI-064.md`
- `docs/planning/MANIFEST.md`
- `evidence/WP-P1-CI-064/`

## 5. Out of Scope

- 製品コード・スキーマの変更。
- ClamAV の署名更新運用(本番の鮮度監視の領域)。
- `conversation_flow`(AI 支援サービスが要る)・隔離UI 4本・`knowledge_search_flow`・`ui_state_flow`(CI-062 の分類のまま)。

## 6. Deliverables

1. `e2e` ジョブに `clamav` サービスを追加する(`database` ジョブと同じ image digest・health-check)。
2. `CLAMAV_HOST` / `CLAMAV_PORT` をジョブ env に渡す(worker がスキャンする)。
3. 実行するフローに `attachment_flow` を追加し、**6本**を順に実行する。
4. 除外台帳を更新する(`attachment` を除外から外す)。

## 7. Acceptance Criteria

- [ ] `e2e` ジョブに `clamav` サービスがあり、`CLAMAV_HOST` / `CLAMAV_PORT` が設定されている
- [ ] `attachment_flow` が実行され、失敗すればジョブが落ちる
- [ ] ローカルで6本(audit_export / group / relation / portal / leaver / attachment)を連続実行して全て緑
- [ ] 除外台帳が更新されている(黙って除外しない)

## 8. Verification and Evidence

- ClamAV を起動した状態で `attachment_flow` を実行(スキャン有効)
- 6本を連続実行して全て緑
- CI の `e2e` ジョブ

Evidence: `evidence/WP-P1-CI-064/<YYYYMMDD-HHMM>/`

## 9. Security and Audit

- ClamAV は使い捨て・CI 専用。Secret を追加しない。
- 認可・RLS・監査・Secret の変更は無い。

## 10. Rollback

ワークフローの revert で戻る。

## 11. References

[[WP-P1-CI-062]] / [[WP-P1-CI-063]] / [[04.23_Wiring_Verification]]

## 12. Definition of Done

- [ ] §7 をすべて満たす
- [ ] §8 の Evidence を保存した
- [ ] WP台帳・RTM・MANIFEST を更新した
- [ ] Execution Log へ追記した

## 13. Execution Log

| Date | Actor | Commit/PR | Result | Evidence | Notes |
|---|---|---|---|---|---|
| 2026-12-06 | lead (DeepSeek Harness) | (本ブランチ、未マージ) | In progress | `evidence/WP-P1-CI-064/` | PO 承認「ClamAV を CI に追加して attachment_flow を配線」で起票 |

### 2026-12-06 実装(ClamAV + 添付の通し確認)

**完了**:

- `e2e` ジョブに `clamav` サービス(固定 digest、`--health-start-period 120s`)を追加した。
- `CLAMAV_HOST` / `CLAMAV_PORT` をジョブ env に追加した(worker が実スキャンする)。
- 実行するフローを **6本**に拡張し、`attachment_flow` を追加した。
- 除外台帳から `attachment` を外した。

**実測(ローカル、ClamAV 実起動)**:

```text
clamd: 起動36秒で ready(Clamd is up)
attachment_flow exit=0 ok=18 ng=0   ← 従来 12 OK / 3 NG / timeout
6本の連続実行: audit_export / group / relation / portal / leaver / attachment すべて exit=0
```

**実行したコマンド**:

```bash
docker run -d --name solvi-cl-av -p 127.0.0.1:3310:3310 \
  clamav/clamav:1.4.3@sha256:75fb5fd95fcbe1d7e6d240c369c1572b686ee2c95949d1042b5148de8eddebb4
docker exec solvi-cl-av clamdcheck.sh          # → Clamd is up
export CLAMAV_HOST=127.0.0.1 CLAMAV_PORT=3310
npx tsx services/worker/src/main.ts &            # worker がスキャンする
node tools/e2e/attachment_flow.mjs              # → 18 OK / 0 NG
for name in audit_export_flow group_flow relation_flow portal_flow leaver_flow attachment_flow; do
  timeout 240 node "tools/e2e/$name.mjs" > "/tmp/cl-$name.log" 2>&1
  echo "$name exit=$? ng=$(grep -c '^NG ' "/tmp/cl-$name.log")"
done
```

**セキュリティ影響**: なし(CI 専用の使い捨てスキャナ。Secret の追加なし)。

**未解決**: なし。`conversation` ほかは CI-062 の分類のまま。
