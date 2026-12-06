# WP-P1-CI-062 検証記録 (20261206-0950)

## 目的

[[WP-P1-CI-061]] が実測だけ残した E2E(13本)を分類し、**実測で緑のフローを CI に入れる**。
通らないフローは理由と再開条件を残す(黙って除外しない)。

## 方法

**1本ごとに DB を作り直してから実行**した(共有状態に依存しない結果を得るため)。

```bash
# 各フローの前に
psql -c "DROP SCHEMA public CASCADE; CREATE SCHEMA public;"
npm run db:migrate
node tools/bootstrap_roles.mjs
npm run db:seed
node tools/e2e/<flow>.mjs
```

環境: PostgreSQL 16.6(固定 digest・arm64 は `--platform=linux/amd64`)、SeaweedFS 4.52、
API(`tsx`)・Web(`next dev`、`API_BASE_URL=http://127.0.0.1:3001`)・Worker を起動、合成データのみ。

## 結果(全13本)

| フロー | 結果 | 分類 |
|---|---|---|
| `audit_export_flow` | 16 OK / 0 NG / exit 0 | **緑** |
| `group_flow` | 27 OK / 0 NG / exit 0 | **緑** |
| `relation_flow` | 32 OK / 0 NG / exit 0 | **緑** |
| `portal_flow` | 50 OK / 1 NG / exit 1 | **検査側**: `fetch` では見えないクライアント描画後のUI(`操作中の組織` は `AppFrame`/`SupportFrame` に実装済み) |
| `conversation_flow` | 48 OK / 1 NG / exit 1 | **検査側**: 同上(`見立て` は `AssessmentForm` に実装済み) |
| `leaver_flow` | 49 OK / 7 NG / exit 1 | **検査側**: 同上(`アクセス停止中` 等は `UserDirectoryForms` に実装済み)。`二重承認` は**API のエラーメッセージ**(`user-admin.service.ts`)で、操作後にしか現れない |
| `attachment_flow` | 12 OK / 3 NG / exit 1 | **環境**: ClamAV + worker のスキャン完了待ちが必要(今回は scanning disabled) |
| `knowledge_search_flow` | 0 OK / 0 NG / exit 1 | **要調査**: `KNOWLEDGE_UI_RUN_FAILED`(内部エラーは秘匿されるため原因不明) |
| `operations_overview_flow` | `FAIL ... isolated UI` | **履歴**: 隔離UIハーネスがコミット `e60131f` を抽出する。履歴はスナップショット取り込みで失われている(DEC-009 と同じ) |
| `requester_portal_flow` | 同上 | 同上 |
| `ticket_queue_flow` | 同上 | 同上 |
| `user_directory_flow` | 同上 | 同上 |
| `ui_state_flow` | 未実行 | **設計**: `docker stop` で API を止めるため専用の実行方法が必要 |

### 緑の3本を連続実行した確認

```text
$ (DB を作り直してから順に実行)
audit_export_flow exit=0 ng=0
group_flow        exit=0 ng=0
relation_flow     exit=0 ng=0
sequence_failed=0
```

## 除外したフローの再開条件

| フロー | 再開条件 |
|---|---|
| portal / conversation / leaver | ブラウザ駆動(Playwright)の検査へ書き換える後続WP |
| attachment | CI に ClamAV を追加し、スキャン完了を待つ手順を入れる |
| knowledge_search | 失敗原因の特定(内部エラーが秘匿されるため、まずログを取れるようにする) |
| operations_overview / requester_portal / ticket_queue / user_directory | 現行コミット基準の隔離ハーネスを作り直す(履歴は復元不能) |
| ui_state | 専用ジョブ(`docker stop` を使える環境)で実行する |

## 変更

- `.github/workflows/ci.yml`: `e2e` ジョブ(緑の3本 + 除外台帳のコメント)
- `docs/planning/06_WorkPackages/P1_Foundation/WP-P1-CI-062.md`(新規)
- `docs/planning/06_WorkPackages/06.0_WorkPackage_Register.md`
- `docs/planning/MANIFEST.md`

## セキュリティ影響

なし(CI と検査のみ。認可・RLS・監査・Secret の変更は無い)。

## 未解決

- 上表の除外10本(理由と再開条件は上記)。
