# WP-P1-DEV-026 実行記録 (20261205-1608)

## 対象と環境

- Repo: /Users/jp.infra/Dev/SOLVI (worktree: .claude/worktrees/wp-dev-026)
- Branch: wp/WP-P1-DEV-026
- Base commit: 3f0637a (codex/wp-p3-knwui-062)
- 日時: 20261205-1608
- 目的: Fit & Gap 是正バッチ1 の起票（WP-P1-CI-027 / WP-P1-SEC-028）と台帳の更新。実装は含まない。

## 実行したコマンドと結果

```text
$ node tools/check_allowed_paths.mjs
checked 109 baseline work packages, 1205 allowed paths
OK: すべてのAllowed Pathがリポジトリ構造と一致しています。
(exit 0)

$ node tools/check_workpackages.mjs
A. WPノートと台帳の突き合わせ
  OK   WPノート 147 件すべてに台帳の行がある
B. 台帳の行とノートの frontmatter
  OK   すべてのWPノートが phase / workstream / risk / story_points を持つ
C. 集計(台帳の記載と導出値)
  OK   導出値: WP 147 件 / 978 ポイント
  OK   台帳の集計は導出値と一致している
D. 件数の写し
  OK   台帳の外にWP件数の写しは無い
OK: WP台帳は実体と一致しています
(exit 0)

$ node tools/check_traceability.mjs
B. 台帳とWPノートの相互参照
  OK   片側だけの主張は無い
C. 実在しない要求IDの参照
  OK   参照されている要求IDはすべて台帳に存在する
OK: 要求と実装・検査の対応は台帳と一致しています
(exit 0)
```

最初の実行では traceability が 4 件の「片側だけの主張」で失敗した（WP-P1-DEV-026 / WP-P1-CI-027 / WP-P1-SEC-028 が要求を担うと書いているのに台帳の WP 列に無い）。`03.18_Requirements_Traceability_Matrix.md` の該当 3 行へ WP リンクを追加し、再実行で exit 0 を確認した。

## 起票した WP

- `WP-P1-CI-027`: Allowed Paths 検査を差分対応にし、無言スキップを無くす（5pt / risk medium / Gate 1）
- `WP-P1-SEC-028`: 監査者ロールの組織可視集合を一覧と詳細で一致させる（5pt / risk high / Gate 1）

14 件の叙述調 WP は、§4 を証跡から確定できないため**推測で補完しない**。WP-P1-CI-027 の中で、期限付きの除外台帳（`reviewBy: 2027-03-31`）として明示的に扱う。

## 変更ファイル

- `docs/planning/06_WorkPackages/P1_Foundation/WP-P1-DEV-026.md`（新規）
- `docs/planning/06_WorkPackages/P1_Foundation/WP-P1-CI-027.md`（新規）
- `docs/planning/06_WorkPackages/P1_Foundation/WP-P1-SEC-028.md`（新規）
- `docs/planning/06_WorkPackages/06.0_WorkPackage_Register.md`（3 行追加・集計更新）
- `docs/planning/06_WorkPackages/06.1_Dependency_Map.md`（依存辺 6 本追加）
- `docs/planning/03_Requirements/03.18_Requirements_Traceability_Matrix.md`（WP 列 3 行更新）
- `docs/planning/MANIFEST.md`（再生成。対象 353 ファイル）

## Migration

なし。スキーマ変更なし。rollback は PR の revert。

## セキュリティ影響

なし（計画文書のみ。コード・設定・権限・秘密・ネットワークへの変更を含まない）。起票した WP-P1-SEC-028 は認可の変更を含むため、実施時に人間のセキュリティレビューを要する。

## 未解決事項

- 外部標準（Composable Architecture Standard v0.1）の採否は未決のため、本バッチの根拠にしていない。
- 14 件の叙述調 WP の §4 は未補完（期限 2027-03-31）。
- 台帳の集計は 147 件 / 978pt に更新された。既存文書（ダッシュボード等）が古い件数を持っていないかは A2 の文書統制で扱う。
