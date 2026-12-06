---
project: SOLVI
doc_id: "WP-P1-CI-065"
title: "SEC-14(外部経路・Gateway 迂回)を実測する"
category: "06_WorkPackages"
type: "workpackage"
status: "baseline"
version: "0.1.0"
created: "2026-12-06"
updated: "2026-12-06"
owner: "SOLVI Product Team"
tags: ["workpackage", "p1", "security", "verification"]
source_of_truth: true
implementation_status: "in-progress"
story_points: 3
risk: "medium"
workstream: "CI"
phase: "P1"
requirement_ids: ["NFR-MNT-001"]
depends_on: ["WP-P1-CI-032"]
aliases: ["WP-P1-CI-065"]
---

# WP-P1-CI-065: SEC-14(外部経路・Gateway 迂回)を実測する

| 項目 | 値 |
|---|---|
| Phase | P1 |
| Workstream | CI |
| Risk | medium |
| Story Points | 3 |
| Suggested Owner | Tech Lead |
| Parallelizable | No(コンテナとネットワークを使う) |
| Gate | Gate 1 |

## 1. Purpose

[[WP-P1-CI-032]] が **Needs Validation** と判定した MUST のうち、SEC-14 だけが残っている。
判定できなかった理由は「docker compose 全スタック(メトリクス公開・ネットワーク)を起動していない」ことである。

対象となる要求(Composable Architecture Standard SEC-14 / MUST):

> 外部サービスの直接経路・管理口・非同期経路を含む信頼境界を設計。
> Gatewayを強制点にする場合、迂回不能を確認。EEコード無断利用やライセンス検証回避は禁止。

本WPは **実測して判定するだけ**で、製品コード・compose は変更しない。
欠陥が見つかった場合は、このWPで直さず**後続WPとして起票**する(CI-032 と同じ規律)。

## 2. Requirement IDs

`NFR-MNT-001`(検証の実行)。SEC-14 は外部標準の要求であり RTM の行は無い。

## 3. Dependencies

[[WP-P1-CI-032]](Needs Validation の判定。Done)

## 4. Scope / Allowed Paths

- `docs/planning/06_WorkPackages/P1_Foundation/WP-P1-CI-065.md`
- `docs/planning/06_WorkPackages/06.0_WorkPackage_Register.md`
- `docs/planning/03_Requirements/03.18_Requirements_Traceability_Matrix.md`
- `docs/planning/MANIFEST.md`
- `evidence/WP-P1-CI-065/`

## 5. Out of Scope

- **compose・製品コードの変更。** 本WPは何も直さない。
- 本番環境のネットワーク設計(クラウドのセキュリティグループ等)。ローカルの compose のみ。
- EEコード・ライセンス検証(該当するコードが無い)。
- 見つかった欠陥の修正(後続WPとして起票する)。

## 6. Deliverables

1. `docker compose config` から**公開ポートとネットワーク**を一覧化する。
2. 実行時の**到達性**を実測する(分離ネットワークから DB/Executor に到達できないこと)。
3. SEC-14 の**判定**(適合 / 部分適合 / 不適合)と根拠を記録する。
4. 欠陥があれば**後続WPの提案**を §13 に書く。

## 7. Acceptance Criteria

- [ ] 全サービスの公開ポート(ホスト束縛アドレス付き)とネットワークを一覧化した
- [ ] 分離ネットワーク(`ai`)から DB・Executor に到達できないことを実測した
- [ ] Executor がホストへ公開されていないことを確認した
- [ ] SEC-14 の判定と根拠を記録した
- [ ] 見つかった欠陥の後続WPを提案した

## 8. Verification and Evidence

- `docker compose config --format json`(ポート・ネットワーク)
- `docker compose up -d postgres` + 分離ネットワークからの到達性試験
- `docker port`(束縛アドレス)

Evidence: `evidence/WP-P1-CI-065/<YYYYMMDD-HHMM>/`

## 9. Security and Audit

- 使い捨てのローカル compose と合成データのみ。実資格情報は使わない(.env はコミットしない)。
- 本WPは検証のみで、認可・RLS・監査を変更しない。

## 10. Rollback

文書とEvidenceのみ。スタックは `docker compose down -v` で破棄する。

## 11. References

[[WP-P1-CI-032]] / [[04.22_Gate_Definitions]] / Composable Architecture Standard SEC-14

## 12. Definition of Done

- [ ] §7 をすべて満たす
- [ ] §8 の Evidence を保存した
- [ ] WP台帳・MANIFEST を更新した
- [ ] Execution Log へ追記した

## 13. Execution Log

| Date | Actor | Commit/PR | Result | Evidence | Notes |
|---|---|---|---|---|---|
| 2026-12-06 | lead (DeepSeek Harness) | (本ブランチ、未マージ) | In progress | `evidence/WP-P1-CI-065/` | PO 承認「(A) SEC-14 の実測」で起票 |

### 2026-12-06 実測と判定

**強制点の整理**: SOLVI のローカル構成に **Gateway は無い**。したがって「Gateway を強制点にする場合の迂回不能」は
適用外であり、実際の強制点は **(a) Docker ネットワーク分離** と **(b) 公開ポートの束縛方針** である。

**適合している点(実測)**:

- `executor` は `expose: 3003` のみで、**ホストへ公開されていない**。
- `ai-advisor` は `ai` ネットワークのみ。**名前解決の失敗だけでは到達不能の証明にならない**ため、
  コンテナ IP を直接指定して確かめた。default ネットワークからは同じ IP へ `REACHABLE`(正の対照)、
  `ai` ネットワークからは **UNREACHABLE**(`nc` は接続不可、実際の AI サービス image は `TimeoutError`)。
  Executor の待受ポート 3003 を持つコンテナを default に置いた対照でも同じ結果
  (AGENTS §1.3 の「AI から Executor へ到達する経路を作らない」を満たす)。
- `seaweedfs`(9100)と `clamav`(3310)は **127.0.0.1 束縛**。
- EEコード・ライセンス検証の実装は無い(該当なし)。

**不適合の点(実測)**: 管理口が **0.0.0.0** で公開されている。

| サービス | 公開 | 影響 |
|---|---|---|
| postgres | `0.0.0.0:5433` | 同一ネットワークの他端末から DB へ到達できる(`.env` の資格情報で接続可能) |
| worker | `0.0.0.0:3002` | 内部サービスが LAN に露出 |
| api(メトリクス) | `0.0.0.0:9464` | 指標の露出 |
| prometheus | `0.0.0.0:9090` | `--web.enable-lifecycle` が有効で、**HTTP から設定リロード**を要求できる |
| alertmanager | `0.0.0.0:9093` | 通知設定の管理口が露出 |
| jaeger | `0.0.0.0:16686`, `0.0.0.0:4318` | トレースの閲覧・OTLP 受信が露出 |
| alert-sink | `0.0.0.0:9466` | 受信口が露出 |
| ai-advisor | `0.0.0.0:3004` | 助言 API が露出 |

`seaweedfs` と `clamav` が採っている **`127.0.0.1:` 束縛**を、上表にも適用するのが一貫した修正である。

**判定: 部分適合(要修正)** — 信頼境界の設計(実行者を公開しない・AI を分離する)は成立しているが、
**管理口が境界の外(ホストの全インターフェース)に出ている**。


**再判定(2026-12-06、WP-P1-SEC-066 のマージ後): 適合**。

管理ポートはすべて `127.0.0.1` に束縛され([[ADR-0032_Local_Stack_Loopback_Only_Ports]])、
[[WP-P1-CI-067]] の検査(`npm run check:ports`)で「記述された公開ポートの非ループバック 0 件」を固定した。
AI の分離・Executor の非公開も変わらないため、SEC-14 の3条件はすべて満たされる。
**後続WPの提案**: `WP-P1-SEC-066 管理ポートをループバックへ束縛する`(compose の `ports` に `127.0.0.1:` を付け、
prometheus の `--web.enable-lifecycle` を見直す)。本WPでは修正しない。
