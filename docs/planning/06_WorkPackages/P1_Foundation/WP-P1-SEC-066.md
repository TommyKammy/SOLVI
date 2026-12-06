---
project: SOLVI
doc_id: "WP-P1-SEC-066"
title: "管理ポートをループバックへ束縛する"
category: "06_WorkPackages"
type: "workpackage"
status: "baseline"
version: "0.1.0"
created: "2026-12-06"
updated: "2026-12-06"
owner: "SOLVI Product Team"
tags: ["workpackage", "p1", "security", "network"]
source_of_truth: true
implementation_status: "in-progress"
story_points: 3
risk: "medium"
workstream: "SEC"
phase: "P1"
requirement_ids: ["NFR-MNT-001"]
depends_on: ["WP-P1-CI-065"]
aliases: ["WP-P1-SEC-066"]
---

# WP-P1-SEC-066: 管理ポートをループバックへ束縛する

| 項目 | 値 |
|---|---|
| Phase | P1 |
| Workstream | SEC |
| Risk | medium |
| Story Points | 3 |
| Suggested Owner | Tech Lead |
| Parallelizable | No(compose を触る) |
| Gate | Gate 1 |

## 1. Purpose

[[WP-P1-CI-065]] の実測で SEC-14 は**部分適合(要修正)** と判定された。
信頼境界の設計(Executor を公開しない・AI を分離する)は成立しているが、**管理口が `0.0.0.0` で公開**されている。

| サービス | 実測された公開 |
|---|---|
| postgres | `0.0.0.0:5433` |
| worker | `0.0.0.0:3002` |
| api(メトリクス) | `0.0.0.0:9464` |
| prometheus | `0.0.0.0:9090`(`--web.enable-lifecycle` 有効) |
| alertmanager | `0.0.0.0:9093` |
| jaeger | `0.0.0.0:16686`, `0.0.0.0:4318` |
| alert-sink | `0.0.0.0:9466` |
| ai-advisor | `0.0.0.0:3004` |

同一ネットワークの他端末から DB・指標・管理 UI に到達できる状態だった。
`seaweedfs` と `clamav` が既に採っている **`127.0.0.1:` 束縛**を、残りにも適用する。

## 2. Requirement IDs

`NFR-MNT-001`(SEC-14 は外部標準の要求であり RTM の行は無い)

## 3. Dependencies

[[WP-P1-CI-065]](SEC-14 の実測。Done)

## 4. Scope / Allowed Paths

- `docker-compose.yml`
- `docs/planning/07_ADR/ADR-0032_Local_Stack_Loopback_Only_Ports.md`(新規)
- `docs/planning/07_ADR/07.0_ADR_Index.md`
- `docs/planning/06_WorkPackages/06.0_WorkPackage_Register.md`
- `docs/planning/03_Requirements/03.18_Requirements_Traceability_Matrix.md`
- `docs/planning/06_WorkPackages/P1_Foundation/WP-P1-SEC-066.md`
- `docs/planning/MANIFEST.md`
- `evidence/WP-P1-SEC-066/`

## 5. Out of Scope

- アプリケーションの待受ポート(コンテナ内)は変えない。変えるのは**ホスト側の束縛アドレス**だけ。
- 本番のネットワーク設計(クラウドのセキュリティグループ等)。
- Executor の分離(`expose` のみ)は既に満たしている。
- LAN から見せるための override ファイルの追加(必要な人が `docker-compose.override.yml` で行う)。

## 6. Deliverables

1. `docker-compose.yml` の**公開ポート 13 件すべて**を `127.0.0.1:` 束縛にする。
2. Prometheus の `--web.enable-lifecycle` を削除する(リポジトリ内に `/-/reload` の利用が無いことを確認済み)。
3. 方針を compose の先頭にコメントで残す(LAN へ出す場合は override で明示する)。

## 7. Acceptance Criteria

- [ ] `docker compose config` の全公開ポートが `127.0.0.1` に束縛されている(**非ループバック 0 件**)
- [ ] `--web.enable-lifecycle` が compose から消えている
- [ ] ループバック束縛でも `127.0.0.1` から通常どおり接続できる(postgres で実測)
- [ ] `npm run check:all` / `format:check` が通る

## 8. Verification and Evidence

- `docker compose config --format json` で束縛アドレスを一覧化
- `docker compose up -d postgres` + `127.0.0.1:5433` への接続

Evidence: `evidence/WP-P1-SEC-066/<YYYYMMDD-HHMM>/`

## 9. Security and Audit

- **ネットワーク設定の変更**であり、AGENTS §1.16 により**人間のレビューが必須**。
- 公開範囲を狭める変更(0.0.0.0 → 127.0.0.1)であり、権限を広げる変更ではない。
- 認可・RLS・監査・Secret は変更しない。

## 10. Rollback

`docker-compose.yml` の revert で戻る。データ・スキーマは変えない。

## 11. References

[[WP-P1-CI-065]] / [[04.22_Gate_Definitions]] / Composable Architecture Standard SEC-14

## 12. Definition of Done

- [ ] §7 をすべて満たす
- [ ] §8 の Evidence を保存した
- [ ] WP台帳・RTM・MANIFEST を更新した
- [ ] Execution Log へ追記した

## 13. Execution Log

| Date | Actor | Commit/PR | Result | Evidence | Notes |
|---|---|---|---|---|---|
| 2026-12-06 | lead (DeepSeek Harness) | (本ブランチ、未マージ) | In progress | `evidence/WP-P1-SEC-066/` | PO 承認「(A) WP-P1-SEC-066」で起票 |

### 2026-12-06 実装(ループバック束縛)

**完了**:

- 公開ポート **13 件すべて**を `127.0.0.1:` 束縛にした(postgres / api / api metrics / worker / ai-advisor /
  prometheus / alertmanager / jaeger×2 / alert-sink / web + 既存の seaweedfs / clamav)。
- `--web.enable-lifecycle` を削除した(リポジトリ内に `/-/reload` を使う箇所が無いことを確認)。
- compose の先頭に方針コメントを追加した(LAN へ出す場合は override で明示)。

**検証**: `docker compose config --format json` で **非ループバック 0 件**。
`docker compose up -d postgres` の後、`127.0.0.1:5433` へ接続して `select 1` = 1 を確認。
`npm run check:all` / `format:check` 成功。

**セキュリティ影響**: 公開範囲を狭める変更。ネットワーク設定の変更のため人間のレビューが必要(§1.16)。
**レビュー対応**: 公開ポートの方針は信頼境界の決定であり、AGENTS §1.9 により ADR が必要と指摘された。
`ADR-0032_Local_Stack_Loopback_Only_Ports` を追加し、`07.0_ADR_Index` と compose のコメントから参照した。

**未解決**: なし。
