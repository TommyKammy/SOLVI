# WP-P1-AUD-030 実行記録 (20261205-1650)

## 対象と環境
- Repo: /Users/jp.infra/Dev/SOLVI (worktree: .claude/worktrees/wp-aud-030)
- Branch: wp/WP-P1-AUD-030 / base commit: 5e2ccac(バッチ2)
- Node: v26.13.0 / npm 11.20.0(worktree 内で npm ci --ignore-scripts を実行して依存を解決)
- 日時: 20261205-1650

## 実行したコマンドと結果

```text
$ npx vitest run tests/unit/denial-recorder.test.ts
Tests  6 passed (6)
(exit 0)

$ npx vitest run tests/unit
Test Files  124 passed (124)
Tests  4924 passed | 26 skipped (4950)
(exit 0)

$ npm run typecheck
(exit 0)

$ npm run check:architecture
アーキテクチャ検査: 286 ファイル / 6 ルール
OK: 禁止依存はありません。
(exit 0)

$ node tools/check_unwired.mjs
注記  Prometheus へ接続できないため 8 件のメトリクス実在を確認できません
OK: 「定義したが動いていない」箇所は見つかりませんでした(注記 5 件)
(exit 0)

$ node tools/check_no_skipped_tests.mjs
OK: 未注釈・期限切れの skip はありません。
(exit 0)

$ npx eslint (変更4ファイル)
(exit 0)
```

## 何を直したか

1. **無音の失敗を無くした。** 生産経路の PoolDenialRecorder に onError が渡っていなかった。services/api/src/main.ts で、構造化ログ(logger.error)とメトリクス(solvi.audit.denial_write_failures)へ接続した。
2. **拒否が 500 になり得る経路を塞いだ。** pool.connect() が try の外にあり、DB不達時に record() が reject していた。接続・書込み・release のどの失敗でも reject しないことをテストで固定した。
3. **どこで落ちたかを区別できる。** stage: connect | write | release を通知とメトリクス属性に載せた。
4. **観測の失敗で拒否を壊さない。** onError 自体が投げても record() は reject しない。

## 変更ファイル
- services/api/src/common/audit/denial-recorder.ts
- services/api/src/main.ts
- packages/shared/src/observability/metrics.ts
- tests/unit/denial-recorder.test.ts(新規)
- docs/planning/06_WorkPackages/P1_Foundation/WP-P1-AUD-030.md
- evidence/WP-P1-AUD-030/20261205-1650/README.md

## Migration

なし。rollback は PR の revert。

## セキュリティ影響

- 監査経路の観測性が上がる(権限は増えない)。拒否の応答は変わらない。
- ログとメトリクスに載せるのはエラーと stage のみ。入力本文・主体ID・トークン・メールアドレスは載せない(AGENTS.md §1.8 / 02.17 §4)。
- 人間のレビューが必要(AGENTS.md §1.16「監査」)。

## 未解決事項

- 拒否監査が失敗したときの意味論(拒否リクエストを失敗させるか、durable retry するか)は ADR 未決。本WPは観測までで、意味論は変えていない。
- Prometheus に接続できないため、新しいカウンタの実在確認は静的のみ。
- 本番の監視ダッシュボード・アラートへの追加は行っていない(必要なら別PR)。
