---
project: SOLVI
doc_id: "WP-P1-DEV-061"
title: "本番ビルドをCIで検証し、NODE_ENVの落とし穴を固定する"
category: "06_WorkPackages"
type: "workpackage"
status: "baseline"
version: "0.1.0"
created: "2026-12-06"
updated: "2026-12-06"
owner: "SOLVI Product Team"
tags: ["workpackage", "p1", "dev", "ci", "build"]
source_of_truth: true
implementation_status: "in-progress"
story_points: 3
risk: "low"
workstream: "DEV"
phase: "P1"
requirement_ids: ["NFR-MNT-001"]
depends_on: ["WP-P1-CI-006", "WP-P1-CI-061"]
aliases: ["WP-P1-DEV-061"]
---

# WP-P1-DEV-061: 本番ビルドをCIで検証し、NODE_ENVの落とし穴を固定する

| 項目 | 値 |
|---|---|
| Phase | P1 |
| Workstream | DEV |
| Risk | low |
| Story Points | 3 |
| Suggested Owner | Tech Lead |
| Parallelizable | Yes(CI のみ) |
| Gate | Gate 1 |

## 1. Purpose

CI は単体・統合・型検査・a11y を回しているが、**本番ビルド(`npm run build`)を一度も実行していない**。
ローカルの compose は web を `next dev` で動かすため、`next build` は誰も通していなかった。

[[WP-P1-CI-061]] の検証中に「`next build` が失敗する」ように見えたが、原因は**環境変数**だった。

| NODE_ENV | `next build` |
|---|---|
| 未設定(既定) | **成功** |
| `development` | 失敗(`<Html> should not be imported outside of pages/_document` で `/404`, `/500` の prerender が落ちる) |

つまり製品の欠陥ではなく、**「本番ビルドを検証する経路が無い」**という未配線である。
本WPは、CI に本番ビルドのジョブを足し、この落とし穴を**明示的に拒否**して固定する。

## 2. Requirement IDs

`NFR-MNT-001`

## 3. Dependencies

[[WP-P1-CI-006]](CI Quality Gate。Done)、[[WP-P1-CI-061]](カバレッジと a11y の配線。Done)

## 4. Scope / Allowed Paths

- `.github/workflows/ci.yml`
- `docs/planning/06_WorkPackages/06.0_WorkPackage_Register.md`
- `docs/planning/03_Requirements/03.18_Requirements_Traceability_Matrix.md`
- `docs/planning/06_WorkPackages/P1_Foundation/WP-P1-DEV-061.md`
- `docs/planning/MANIFEST.md`
- `evidence/WP-P1-DEV-061/`

## 5. Out of Scope

- 製品コード(`apps/`、`services/`、`packages/`)の変更。**ビルドは既に成功する。**
- 本番イメージ(`Dockerfile.*`)の変更・デプロイ設定。
- `next.config` の変更(standalone 出力のまま)。
- ビルド成果物の配布・キャッシュ最適化。

## 6. Deliverables

1. `.github/workflows/ci.yml` に `build` ジョブを追加する。
   - `npm ci` → **本番ビルド**(既定の `NODE_ENV`)→ 出力の存在確認。
   - 失敗すればジョブを落とす(`continue-on-error` を使わない)。
2. `NODE_ENV=development` での実行を**明示的に拒否**する(理由をコメントに書く)。
3. 落とし穴を WP とワークフローのコメントに記録する。

## 7. Acceptance Criteria

- [ ] `ci.yml` に `build` ジョブがあり、PR で実行される
- [ ] 既定の `NODE_ENV` で `npm run build` を実行し、失敗すればジョブが落ちる
- [ ] `NODE_ENV=development` のときは明示的に失敗する(誤った環境で「壊れている」と誤認しない)
- [ ] ビルド出力の存在を確認する
- [ ] ローカルで同じ手順を再現して実行した Evidence がある

## 8. Verification and Evidence

- `npm run build`(NODE_ENV 未設定)→ 成功
- `NODE_ENV=development npm run build` → 失敗(拒否の根拠)
- CI の `build` ジョブ

Evidence: `evidence/WP-P1-DEV-061/<YYYYMMDD-HHMM>/`

## 9. Security and Audit

- CI とビルドのみ。認可・RLS・監査・Secret の変更は無い。
- ビルドに Secret を渡さない(現状のビルドは環境変数を要求しない)。

## 10. Rollback

ワークフローの revert で戻る。製品コード・スキーマ・データは変えない。

## 11. References

[[WP-P1-CI-006]] / [[WP-P1-CI-061]] / [[04.22_Gate_Definitions]]

## 12. Definition of Done

- [ ] §7 をすべて満たす
- [ ] §8 の Evidence を保存した
- [ ] WP台帳・RTM・MANIFEST を更新した
- [ ] Execution Log へ追記した

## 13. Execution Log

| Date | Actor | Commit/PR | Result | Evidence | Notes |
|---|---|---|---|---|---|
| 2026-12-06 | lead (DeepSeek Harness) | (本ブランチ、未マージ) | In progress | `evidence/WP-P1-DEV-061/` | PO 承認「(A) Web の本番ビルド修復」で起票。実測の結果、製品の欠陥ではなく CI の未配線と判明 |

### 2026-12-06 実装(本番ビルドの CI 検証)

**完了**:

- `.github/workflows/ci.yml` に `build` ジョブを追加した(`npm ci` → 本番ビルド → `BUILD_ID` の確認)。
- `NODE_ENV=development` での実行を**明示的に拒否**する(`next build` はこの環境で落ちる)。
- 製品コードは変更していない。**ビルドは既定の NODE_ENV で成功する**(128 ルート、Middleware 33.6 kB)。

**検証**:
```text
$ unset NODE_ENV; npm run build        → 成功(BUILD_ID 21 bytes)
$ NODE_ENV=development npm run build   → 失敗(<Html> ... /404 で exit 1)
$ NODE_ENV=development bash -c <guard>  → ::error::rejected / exit 1
```
`npm run format:check` / `npm run lint` / `npm run check:all` → 成功。

**セキュリティ影響**: なし(CI とビルドのみ)。

**Evidence**: `evidence/WP-P1-DEV-061/20261206-0910/README.md`

**未解決**: なし。E2E の配線は [[WP-P1-CI-061]] から続く別WPの範囲。
