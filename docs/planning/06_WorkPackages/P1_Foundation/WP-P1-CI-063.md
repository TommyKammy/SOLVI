---
project: SOLVI
doc_id: "WP-P1-CI-063"
title: "E2E の検査を実装に合わせ、緑の5本を CI で実行する"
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
depends_on: ["WP-P1-CI-006", "WP-P1-CI-061", "WP-P1-CI-062"]
aliases: ["WP-P1-CI-063"]
---

# WP-P1-CI-063: E2E の検査を実装に合わせ、緑の5本を CI で実行する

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

[[WP-P1-CI-062]] は `portal` / `conversation` / `leaver` の9 NG を
「`fetch` ではクライアント描画後のUIが見えない」と分類した。**これは半分外れていた。**

実際に画面を開いて確かめると、**検査が間違ったURLを見ていた**。

| 検査 | 実際の実装 |
|---|---|
| `/ops/users` のHTMLに「アクセス停止中」「止める理由」「役割を変える」 | これらは**選択した在籍者のパネル**(`?selected=<userId>`)に出る |
| `/ops/users` のHTMLに「資格情報の設定は別の手順です」 | **作成フォーム**(`?create=agent`)に出る |
| `/ops` のHTMLに「操作中の組織」 | ヘッダは組織を**名前**で示す(ラベルは出さない) |
| 画面HTMLに「二重承認」 | **API のエラーメッセージ**で、操作した後にのみ現れる |

検査を実装に合わせると `portal` と `leaver` は緑になった(ブラウザ不要)。
残る `conversation` は AI 支援サービスが必要で、これは**環境**の不足である。

## 2. Requirement IDs

`NFR-MNT-001`

## 3. Dependencies

[[WP-P1-CI-006]](Done)、[[WP-P1-CI-061]](Done)、[[WP-P1-CI-062]](Done)

## 4. Scope / Allowed Paths

- `tools/e2e/portal_flow.mjs`
- `tools/e2e/leaver_flow.mjs`
- `.github/workflows/ci.yml`
- `docs/planning/06_WorkPackages/06.0_WorkPackage_Register.md`
- `docs/planning/03_Requirements/03.18_Requirements_Traceability_Matrix.md`
- `docs/planning/06_WorkPackages/P1_Foundation/WP-P1-CI-063.md`
- `docs/planning/MANIFEST.md`
- `evidence/WP-P1-CI-063/`

## 5. Out of Scope

- **製品コードの変更。** 画面の文言・URLはそのまま(検査を実装に合わせる)。
- ブラウザ駆動の検査への全面移行(不要と判明した)。
- `conversation_flow` の配線(AI 支援サービスが要る。§13 に再開条件)。
- 隔離UI 4本・`attachment_flow`・`knowledge_search_flow`・`ui_state_flow`(CI-062 の分類のまま)。

## 6. Deliverables

1. `portal_flow` / `leaver_flow` の検査を実装に合わせる(**意味を弱めない**)。
   - 組織: ヘッダに出る**組織名**で確かめる。
   - 在籍者の状態・操作: 選択パネル(`?selected=`)で確かめる。
   - 資格情報: 作成フォーム(`?create=`)で確かめる。
   - 二重承認: API の応答文言で確かめる。
2. `ci.yml` の `e2e` ジョブに **portal / leaver を追加**し、5本を順に実行する。
3. 除外台帳を更新する(`conversation` の理由を「AI 支援サービスが必要」に修正)。

## 7. Acceptance Criteria

- [ ] `portal_flow` が新しいDBで **0 NG**(従来 1 NG)
- [ ] `leaver_flow` が新しいDBで **0 NG**(従来 7 NG)
- [ ] CI の `e2e` ジョブが5本(audit_export / group / relation / portal / leaver)を順に実行し、1本でも失敗すれば落ちる
- [ ] `conversation` の除外理由が「AI 支援サービスが必要」に更新されている
- [ ] before/after の実測が Evidence にある

## 8. Verification and Evidence

- 新しいDBで各フローを実行(before/after)
- 5本を連続実行して全て緑
- CI の `e2e` ジョブ

Evidence: `evidence/WP-P1-CI-063/<YYYYMMDD-HHMM>/`

## 9. Security and Audit

- 検査のみ。認可・RLS・監査・Secret・製品コードの変更は無い。

## 10. Rollback

検査とワークフローの revert で戻る。

## 11. References

[[WP-P1-CI-062]] / [[04.23_Wiring_Verification]]

## 12. Definition of Done

- [ ] §7 をすべて満たす
- [ ] §8 の Evidence を保存した
- [ ] WP台帳・RTM・MANIFEST を更新した
- [ ] Execution Log へ追記した

## 13. Execution Log

| Date | Actor | Commit/PR | Result | Evidence | Notes |
|---|---|---|---|---|---|
| 2026-12-06 | lead (DeepSeek Harness) | (本ブランチ、未マージ) | In progress | `evidence/WP-P1-CI-063/` | PO 承認「(A) ブラウザ駆動へ」で起票。調査の結果、検査URLの誤りと判明 |

### 2026-12-06 実装(検査の修正と5本への拡張)

**完了**:

- `portal_flow` / `leaver_flow` の検査を実装に合わせた(意味は弱めていない)。
  - 在籍者の状態・操作 → `?selected=<userId>` のパネル
  - 資格情報の注意書き → `?create=agent` の作成フォーム
  - ヘッダの組織 → **組織名**
  - 二重承認の理由 → **API の応答文言**
- `ci.yml` の `e2e` ジョブを **5本**に拡張(audit_export / group / relation / portal / leaver)。
- 除外台帳の `conversation` を「AI 支援サービスが必要」に修正(ブラウザ不要と判明)。

**実測(新しいDB)**: `portal_flow` 50→51 OK / 1→0 NG、`leaver_flow` 49→57 OK / 7→0 NG。
5本の連続実行は全て exit 0。`conversation_flow` は 48 OK / 1 NG のまま(AI 支援サービスが必要)。

**セキュリティ影響**: なし。**未解決**: `conversation`(AI 支援サービス)、その他は CI-062 の分類のまま。
**レビュー対応**: 期限つき役割の期限が `2026-12-31` の固定値で、その日を過ぎると API が期限を拒否し、
製品が正しくても CI が落ちる状態だった。**実行時点から90日後**へ変更した(表示の確認は「まで」のため値に依存しない)。

**実行したコマンド(そのまま)**:

```bash
# 1本ごとに DB を作り直してから実行する
psql "$DATABASE_ADMIN_URL" -q -c "DROP SCHEMA public CASCADE; CREATE SCHEMA public;"
npm run db:migrate
node tools/bootstrap_roles.mjs
npm run db:seed

# 対象フロー(新しいDBで)
node tools/e2e/portal_flow.mjs
node tools/e2e/leaver_flow.mjs
node tools/e2e/conversation_flow.mjs

# 5本を連続で(新しいDBから)
for name in audit_export_flow group_flow relation_flow portal_flow leaver_flow conversation_flow; do
  timeout 150 node "tools/e2e/$name.mjs" > "/tmp/seq2-$name.log" 2>&1
  echo "$name exit=$? ng=$(grep -c '^NG ' "/tmp/seq2-$name.log")"
done

# リポジトリの検査
npm run format:check
npm run lint
npm run check:all
ruby -ryaml -e "y=YAML.load_file('.github/workflows/ci.yml'); puts y['jobs'].keys.join(',')"
```

**API/Web/Worker の起動(すべての実行で共通)**:

```bash
npx tsx services/api/src/main.ts > /tmp/solvi-br-logs/api.log 2>&1 &
npm run dev -w @solvi/web        > /tmp/solvi-br-logs/web.log 2>&1 &
npx tsx services/worker/src/main.ts > /tmp/solvi-br-logs/worker.log 2>&1 &
# API_BASE_URL=http://127.0.0.1:3001 を Web に渡す(未設定だと compose の api:3001 を見る)
```

