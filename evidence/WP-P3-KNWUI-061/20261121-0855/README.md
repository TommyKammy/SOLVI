# 選択書式・段落移動・表のアイコン操作

[このMacで試作を開く](http://127.0.0.1:36161/)。試作ソースは `39fb4a1668c8d50025197f8ef5ea64fa78d20d17`。Novelの文字選択メニューとブロック横のハンドルを参考に、既存のTiptap 3.34.0上で実装した。書式メニューには既存の専用lockfileに含まれるReactのBubbleMenuを使用する。[Novelの実装例](https://github.com/steven-tey/novel/blob/fa95098e66476c466faebb8211baa5869c101a9c/apps/web/components/tailwind/advanced-editor.tsx) · [TiptapのBubbleMenu](https://tiptap.dev/docs/editor/extensions/functionality/bubble-menu)

## 操作

- 本文またはセルの中の文字を選び、選択位置に表示される太字・斜体・インラインコードのアイコンを押す。同じ書式を再度押すと解除できる。コードブロック内ではメニューを表示しない（選択開始位置で判定）。
- 本文に複数のブロックがあると、通常段落の左に6点のハンドルが表示される。押したまま移動し、挿入線の位置で離す。Escapeでドラッグを取り消せる。ハンドルをクリックするかキーボードで開くと、上下ボタンで1ブロックずつ移動できる。移動元は本文直下の通常段落で、表・見出し・リストの前後にも移動できる。
- 通常段落にカーソルを置き、表アイコンまたは段落先頭の `/表` で表を挿入する。セルをクリックすると、行・列それぞれの追加と削除の6つのアイコンが現れる。各ボタンをホバーすると日本語の操作名を表示する。保存・レビューなどのフォーム操作はアイコンに文字ラベルを併記する。

## 2026-11-21のブラウザ検証

| 基準 | 独立した期待値との照合 | Chromium | WebKit |
|---|---|---|---|
| F1 | 表アイコンから挿入してUndo、Shift＋矢印とダブルクリックで部分選択、太字の適用・解除・再適用、斜体、セル内コード。表操作6件のアイコンと名前、375pxでの選択メニューの配置・axe違反0件。HTML3往復と保存・再読込後の期待JSON・HTML一致 | [実測](chromium-F1.json) · [画面](chromium-selection-icons.png) | [実測](webkit-F1.json) · [画面](webkit-selection-icons.png) |
| D1 | マウスの押下・移動・解放で書式付き段落を先頭から末尾へ、末尾から先頭へ移動。途中の表とリストを保持。Escape取消、Undo/Redo、キーボード移動、HTML3往復と保存・再読込を照合 | [実測](chromium-D1.json) · [ドラッグ中](chromium-paragraph-drag.png) | [実測](webkit-D1.json) · [ドラッグ中](webkit-paragraph-drag.png) |
| T1〜T4 | スラッシュメニューと表の6つのアイコンによる行列操作、セルの編集、HTML往復、最小サイズの保護、履歴 | [行列編集](chromium-T3.json) | [行列編集](webkit-T3.json) |

各エンジン17件、計34件合格。各ケースは新規ブラウザコンテキストで1回。エンジンの版と各ケースの詳細は個別JSONに記録した。日本語IMEの実機確認は従来のスキップ判断を継続。[全件の結果](results.json)

試作ディレクトリでの再現コマンド。

```sh
NEXT_TELEMETRY_DISABLED=1 npm run build
CHROME_CHANNEL=chrome npm run verify -- ../repeat-editor-tools
```
