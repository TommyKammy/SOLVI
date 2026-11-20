# 記事編集の隔離試作　検証記録

**2026-11-20の判定は採用保留。** HTML往復はChromium・WebKitで各6件合格した。日本語IMEの候補ウィンドウを使った執筆担当の実機操作、およびセキュリティに関する人間レビューは未実施。

## 実行環境

試作コードのコミットは `cc1319e57cded727d0600115312af074e011875f`。macOS 27.2.1（26B131）、Apple Silicon、Node.js 26.13.0、npm 11.20.0。Chromiumはインストール済みGoogle Chrome 157.0.8103.79、WebKitはPlaywright同梱 26.5。既存SOLVIのPlaywright 1.62.0とaxe-core 4.12.1を使用した。ブラウザごと・ケースごとに空のブラウザコンテキストから開始し、各JSONに日時、実測値、失敗時の差分を記録する。

## 結果

| 項目 | 判定根拠 | Chromium | WebKit |
|---|---|---|---|
| H1 | 3周の出力HTML・文書・描画と、保存再読込が手書き期待値に一致 | [合格](chromium-H1.json) | [合格](webkit-H1.json) |
| H2 | ソースで手順とリンクを更新し、画面で太字にした範囲が一致 | [合格](chromium-H2.json) | [合格](webkit-H2.json) |
| H3 | タグ別名・引用符・文字参照が同じ文書とHTMLに収束 | [合格](chromium-H3.json) | [合格](webkit-H3.json) |
| H4 | 4つの拒否理由と位置、ソース保持・修正復帰、直接JSON検証の422が2件 | [合格](chromium-H4.json) | [合格](webkit-H4.json) |
| H5 | 取消と未適用中の保存・レビュー抑止。明示保存1回、レビュー0回 | [合格](chromium-H5.json) | [合格](webkit-H5.json) |
| H6 | 旧本文の山括弧、2下書きの独立性、原本からの再作成を確認 | [合格](chromium-H6.json) | [合格](webkit-H6.json) |
| U1 | キーボード編集・適用・取消・保存。両テーマ・両幅で横はみ出しとaxe違反0件 | [合格](chromium-U1.json) | [合格](webkit-U1.json) |

H1〜H6は各エンジンで1試行、H1内で3往復。比較対象は合成記事の見出し、リスト、マーク、リンク先、コード中の改行・字下げ。[元ソースと手書き期待値](../prototype/fixtures.mjs) · [全結果](results.json)

U1は1440px・375px、light・dark、ビジュアル・ソースエラー画面の組合せ。各U1ログに16枚（各エンジン8枚）の画面への参照がある。macOS版WebKitではOption+Tabで全コントロールへ移動した。375pxはデスクトップブラウザのビューポート幅。

## 日本語IMEの実機確認票

WindowsのEdge＋Microsoft IME、macOSのSafari＋日本語入力、iPhone実機のSafari＋日本語かなキーボードを使う。下表を各環境で各3回、毎回新規下書きから実施する。現時点の完了は0/36試行。URLのクエリを外して画面を開くと、新しい空の下書きになる。

| 項目 | 人が確認する点 |
|---|---|
| I1 確定 | 「前後」の間で「変更」を候補から確定し「済」を入力する。「前変更済後」1段落、保存・レビュー0回、余分な改段落0件 |
| I2 候補変更・取消 | 番号付き手順の末尾で候補を変えて未確定文字を取り消し、再入力して確定する。「手順確認」1項目、余分な文字・項目0件 |
| I3 選択置換・履歴 | 見出しと手順を作り、2項目目の選択文字「旧」をIMEで「更新」に置換。Undo/Redoと保存・再読込後の文書を照合する |
| I4 モード切替 | 変換中にHTML切替を操作し、未確定文字・重複確定の有無を確認する。新規下書きでソース中の日本語を変換して適用し、確定語が1回だけ反映されることを確認する |

合成記事だけを使い、試行ごとに環境・IME版・日時・操作、候補表示から確定までの画面、検証用の文書データ、保存・レビュー回数を残す。各回の期待値は [WP §7](../../../docs/planning/06_WorkPackages/P3_Knowledge/WP-P3-KNWUI-061.md#7-acceptance-criteria) を参照。端末からは、その端末のlocalhostで起動するか、テスト用の信頼されたHTTPS経路でアクセスする。下書きはブラウザのlocalStorageに保存する。

## 依存監査

A・Bに由来する追加は承認時と同じ53件（MIT 52、BSD-2-Clause 1）。専用lockの各版・integrityに照合した。追加53件にnpm auditの指摘は0件。試作全体のauditは終了コード1。既存Webと同じNext.js 15.5.29（moderate）とそのPostCSS依存（high）に指摘がある。製品採用判断時に基盤側の対応状況もレビューする。[固定版とライセンスの内訳](dependencies.json) · [npm audit結果](npm-audit.json)

## 再現

SOLVIの既存テスト依存とPlaywrightのWebKitを用意したチェックアウトで、以下を実行する。自動試験はlocalhostの空きポートにサーバーを起動し、終了時に閉じる。

```sh
cd evidence/WP-P3-KNWUI-061/prototype
npm ci --ignore-scripts --no-audit --workspaces=false
NEXT_TELEMETRY_DISABLED=1 npm run build
CHROME_CHANNEL=chrome npm run verify -- ../repeat
npm audit --json --workspaces=false
```

人が操作する場合は同じディレクトリで `npm run start -- -p 36161` を実行し、[ローカル試作](http://127.0.0.1:36161/) を開く。通常の製品DB・記事公開APIには接続しない。
