# WP-P1-CI-027 実行記録 (20261205-1627)

## 対象と環境
- Repo: /Users/jp.infra/Dev/SOLVI (worktree: .claude/worktrees/wp-ci-027)
- Branch: wp/WP-P1-CI-027 / base commit: f8497cf (S0)
- 日時: 20261205-1627

## 実行したコマンドと結果

```text
$ node tools/check_allowed_paths.mjs
checked 109 baseline/accepted work packages, 1205 allowed paths, 14 exemptions
OK: すべてのAllowed Pathがリポジトリ構造と一致しています。
(exit 0)

$ node tools/check_allowed_paths.mjs --changed --wp WP-P1-CI-027 --base f8497cf
base: f8497cf
checked 1 work package (WP-P1-CI-027), 8 allowed paths, 14 exemptions, 6 changed files
  変更  .github/workflows/ci.yml
  変更  docs/planning/06_WorkPackages/P1_Foundation/WP-P1-CI-027.md
  変更  evidence/WP-P1-CI-027/20261205-1627/README.md
  変更  tests/unit/check-allowed-paths.test.ts
  変更  tools/check_allowed_paths.mjs
  変更  tools/legacy_wp_exemptions.json
OK: 変更はすべて WP-P1-CI-027 の §4 に含まれています。
(exit 0)

$ npx vitest run tests/unit/check-allowed-paths.test.ts
Test Files  1 passed (1)
Tests  24 passed (24)
(exit 0)

$ npx eslint tools/check_allowed_paths.mjs tests/unit/check-allowed-paths.test.ts
(exit 0)

$ npm run check:skips
OK: 未注釈・期限切れの skip はありません。
(exit 0)

$ npm run typecheck
(exit 0)

$ npm run check:architecture
アーキテクチャ検査: 286 ファイル / 6 ルール
OK: 禁止依存はありません。
(exit 0)

$ npm run lint
(exit 1 / 既存の失敗。evidence/WP-P3-KNWUI-061/prototype/*.js の no-undef 46件。本WPの変更ファイルは単体 eslint で 0)
```

## 検査の意味の変化

- 以前: §4 のパスが**実在するか**だけを検査(差分を見ない)。見出しが一致しないWPは paths 0 件として無言で飛ばされ、baseline 106 件と表示しつつ実際は 92 件しか見ていなかった。
- 以後: §4 の存在・見出し一致・1件以上のパス・除外台帳の妥当性を検査し、PR では **差分が §4 に収まっているか**を検査する。飛ばした件数は出力され、失敗として扱う。

## 除外台帳(14件)

叙述調で書かれた完了済みWP。§4 を証跡から確定できないため**推測で補完しない**。理由と期限(`2027-03-31`)を `tools/legacy_wp_exemptions.json` に記録し、期限切れ・§4 追加後の残存・存在しないWPは失敗する。

- WP-P1-AUD-018, WP-P1-AUD-019, WP-P1-IDM-011〜017, WP-P2-PERF-020, WP-P2-RTM-019, WP-P2-SCAN-012, WP-P2-UISTATE-018, WP-P2-UISTATE-020

## Migration

なし。rollback は PR revert(除外台帳だけの部分 revert はしない)。

## セキュリティ影響

なし(実行時の認可・データ・秘密に触れない)。ただしスコープ統制の唯一の機械検査であり、除外台帳はゲートを弱め得るため、人間のレビューを要する。

## 未解決事項

- リポジトリ全体の `npm run lint` が既存の 46 errors で失敗する(evidence/WP-P3-KNWUI-061/prototype、本WP未変更)。本WPの §7 の当該項目は未充足。
- CI 上の初回実行(PR)は未実施。
- `--changed` の既定 base は、origin/HEAD が分岐元より進んでいる環境では広い差分になる。CI は必ず `--base origin/<base_ref>` を渡す。
