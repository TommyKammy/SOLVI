# WP-P1-CI-063 検証記録 (20261206-1510)

## 目的

[[WP-P1-CI-062]] が「fetch ではクライアント描画後のUIが見えない」と分類した9 NG を、
実装を確かめたうえで解消し、E2E を CI に追加する。

## 判明したこと

**検査が間違ったURLを見ていた。** 画面を実際に開いて確かめた結果:

| 検査が見ていたもの | 実際の実装 |
|---|---|
| `/ops/users` のHTMLに「アクセス停止中」「止める理由」「戻す理由」「役割を変える」 | **選択した在籍者のパネル**(`?selected=<userId>`)に出る |
| `/ops/users` のHTMLに「資格情報の設定は別の手順です」 | **作成フォーム**(`?create=agent`)に出る |
| `/ops` のHTMLに「操作中の組織」 | ヘッダは組織を**名前**(例: サンプル株式会社)で示す |
| 画面HTMLに「二重承認」 | **API のエラーメッセージ**で、操作した後にのみ出る |

ブラウザは不要だった(サーバ描画のHTMLで観測できる)。

## before / after(新しいDBで実行)

| フロー | before | after |
|---|---|---|
| `portal_flow` | 50 OK / **1 NG** / exit 1 | 51 OK / **0 NG** / exit 0 |
| `leaver_flow` | 49 OK / **7 NG** / exit 1 | 57 OK / **0 NG** / exit 0 |
| `conversation_flow` | 48 OK / 1 NG / exit 1 | 48 OK / 1 NG / exit 1(AI 支援サービスが必要) |

## 5本の連続実行(新しいDB)

```text
audit_export_flow exit=0 ng=0
group_flow        exit=0 ng=0
relation_flow     exit=0 ng=0
portal_flow       exit=0 ng=0
leaver_flow       exit=0 ng=0
conversation_flow exit=1 ng=1  ← AI 支援サービスが無いため(CI には入れない)
```

## 変更

- `tools/e2e/portal_flow.mjs`: ヘッダの組織を**名前**で確認(ラベル「操作中の組織」は実装に無い)。
- `tools/e2e/leaver_flow.mjs`
  - 在籍者の状態・操作は `?selected=<userId>` のパネルで確認。
  - 資格情報の注意書きは `?create=agent` の作成フォームで確認。
  - 利用者の追加導線は一覧の `create=agent` / `create=requester` リンクで確認。
  - 期限は `?selected=` のパネルで確認。
  - 二重承認の理由は **API の応答文言**で確認(画面HTMLには出ない)。
- `.github/workflows/ci.yml`: `e2e` ジョブを5本に拡張。除外台帳の `conversation` の理由を
  「AI 支援サービスが必要」に修正。

## セキュリティ影響

なし(検査のみ。認可・RLS・監査・Secret・製品コードの変更は無い)。

## 未解決

- `conversation_flow` は AI 支援サービスを CI に追加するまで除外(理由と再開条件はワークフローに記載)。
- 隔離UI 4本 / `attachment_flow` / `knowledge_search_flow` / `ui_state_flow` は CI-062 の分類のまま。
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
## レビュー対応

期限つき役割の期限が固定値(`2026-12-31`)で、その日以降は API が期限を拒否するため、
製品が正しくても CI が落ちる状態だった。**実行時点から90日後**(`new Date(Date.now() + 90日).toISOString().slice(0,10)`)
に変更し、新しいDBで再実行して **57 OK / 0 NG** を確認した。
