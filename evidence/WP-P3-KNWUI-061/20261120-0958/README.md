# 記事編集のスラッシュコマンド検証

2026-11-20 JST。隔離試作のソースは `52fedeff698ee2266b337319f1d0c5d7783173ad`。段落先頭の半角 `/` でメニューを開き、日本語または別名で絞り込める。選択は上下キーとEnter、またはクリック。初版の5項目は見出し2、見出し3、番号付き手順、箇条書き、コードブロック。[ローカル試作](http://127.0.0.1:36161/)

## ブラウザ実測

macOS 27.2.1（26B131、Apple Silicon）、Google Chrome 157.0.8103.79、Playwright WebKit 26.5。Node.js 26.13.0、npm 11.20.0、Playwright 1.62.0、axe-core 4.12.1。各ケースは新規ブラウザコンテキストで1試行。自動試験は各ケースの日時・ブラウザ版・結果・観測を個別JSONに保存する。

| 基準 | 照合した結果 | Chromium | WebKit |
|---|---|---|---|
| S1 選択 | 全5候補の表示、上下で選択を戻してEnter、日本語の「手順」で絞り込み、クリック選択、後続文字の保持と保存・レビュー0回 | [実測](chromium-S1.json) | [実測](webkit-S1.json) |
| S2 取消・対象外 | Esc後も入力が残る。候補0件、ソース切替、通常の文中、URL、インラインコード、コードブロック、ソース中のスラッシュを確認 | [実測](chromium-S2.json) | [実測](webkit-S2.json) |
| S3 HTML往復 | 5項目それぞれで「確認」を入力。3往復後と保存・再読込後に手書きの期待JSON・HTMLと実際の文書・公開プレビューが一致 | [実測](chromium-S3.json) | [実測](webkit-S3.json) |
| S4 操作性・IMEガード | 375pxと1440pxの明暗両テーマでメニュー位置・選択項目のARIA参照・axeを確認。合成EnterのisComposingとkeyCode 229では文書を保持し、続く通常Enterで番号付き手順を1件作成 | [実測・画面](chromium-S4.json) | [実測・画面](webkit-S4.json) |

全体は各ブラウザ11件（S1〜S4、既存H1〜H6、U1）、合計22件。S3のコマンド生成後の往復は両ブラウザ合計30回。S4の8画面ではaxe違反0件。[全ケースの判定](results.json) · [375pxのメニュー](webkit-375-light-slash.png)

## 実機で確認する項目

I5は未実施（0/9試行）。WindowsのEdge＋Microsoft IME、macOSのSafari＋日本語入力、iPhone実機のSafari＋日本語かなキーボードで各3回実施する。

1. 新しい下書きで半角 `/` の後に「てじゅん」を入力し、日本語IMEの候補から「手順」を選ぶ。
2. PCは最初のEnter、iPhoneは変換候補のタップで確定する。この時点の本文は「/手順」の1段落。コマンドは未実行で、候補メニューが操作でき、保存・レビューは0回。
3. PCは次のEnter、iPhoneはメニューの「番号付き手順」をタップする。手順が1件だけ生成され、そのまま日本語を続けて入力できる。保存・レビューは0回。
4. OS・IME版、候補表示から操作後までの画面、期待値と実測文書、操作回数を記録する。合成イベントのS4は変換候補ウィンドウの証跡には含めない。

既存のI1〜I4（0/36試行）と執筆担当・Security Reviewerの受入も未完了。採否は保留。[既存の実機確認票](../20261120-0944/README.md) · [WPの受入基準](../../../docs/planning/06_WorkPackages/P3_Knowledge/WP-P3-KNWUI-061.md#7-acceptance-criteria)

## 再現と依存

```sh
cd evidence/WP-P3-KNWUI-061/prototype
npm ci --workspaces=false --ignore-scripts --no-audit
NEXT_TELEMETRY_DISABLED=1 npm run build
CHROME_CHANNEL=chrome npm run verify -- ../repeat-slash
npm audit --json --workspaces=false
```

専用lockfileの追加はMITの `@tiptap/suggestion@3.34.0` 1件。以前から固定していたパッケージの版・integrityの変更は0件。npm auditの終了コードは1で、指摘対象は従来と同じNext.js（moderate）とPostCSS（high）。[依存差分](lock-delta.json) · [監査結果](npm-audit.json)
