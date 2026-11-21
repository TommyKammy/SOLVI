---
project: "SOLVI"
doc_id: "WP-P3-KNWUI-061"
title: "Tiptap 3による記事編集の採用検証"
category: "06_WorkPackages"
type: "work-package"
status: "baseline"
version: "0.9.1"
created: "2026-11-20"
updated: "2026-11-21"
owner: "SOLVI Product Team"
tags: ["knowledge", "editor", "ime", "accessibility", "security"]
source_of_truth: true
implementation_status: "in-progress"
phase: "P3"
workstream: "KNWUI"
risk: "high"
story_points: 5
requirement_ids: ["FR-KNW-001", "NFR-UX-002", "NFR-UX-003", "NFR-SEC-005"]
depends_on: []
---

# WP-P3-KNWUI-061 Tiptap 3による記事編集の採用検証

## 1. Purpose

担当者が日本語で書いた手順書をビジュアル・HTMLのどちらから編集しても、意図した内容を保存・再表示できるかを隔離試作で判定する。成果は実測結果と採否の勧告であり、製品への導入判断は [[ADR-0030_Knowledge_Rich_Text_Editing]] のレビューで行う。

| Phase | Workstream | Risk | Story Points | Suggested Owner | Parallelizable | Gate |
|---|---|---|---:|---|---|---|
| P3 | KNWUI | high（依存追加・HTML入力） | 5 | Web担当・記事執筆担当・Security Reviewer | No | Gate 3の検討材料 |

## 2. Requirement IDs

FR-KNW-001（下書き・版）、NFR-UX-002（キーボードと支援技術）、NFR-UX-003（日本語優先）、NFR-SEC-005（入力検証）。段階1はこれらの要件に対する選定検証を担う。

## 3. Dependencies

先行WPへの依存なし。既存画面の操作基準は [[WP-P3-KNWUI-060]] §7 を参照する。独立したフォームとローカルの保存先で試すため、同WPの完了承認は不要。2026-11-20に本WPをbaseline化した。依存追加は以下の事前承認を経て行う（AGENTS.md §1.13）。製品での採用は試作結果を受けてADRで判断する。

### 3.1 隔離試作の依存追加申請（隔離試作に限り承認済み）

**承認範囲**は、Aの編集エンジン4件とBのHTML解析補助1件を§4の隔離試作に追加すること。固定版は2026-11-20に確認した。試作用のpackage.jsonに完全一致の版を記載し、推移依存とintegrityを専用package-lock.jsonに固定した。製品側の依存追加は後続WPの判断とする。

| 区分・直接依存（固定版） | 用途・対応する受入基準 | ライセンス・保守の根拠 | 代替案と選定理由 |
|---|---|---|---|
| A · `@tiptap/core@3.34.0` | 拡張から共通スキーマを組み立て、編集時と保存前に同じ文書構造を検証する（H1・H4）。React連携もこの版をpeer指定する | MIT。Tiptap公式が11月13日に公開。[npmメタデータ](https://registry.npmjs.org/@tiptap%2fcore/3.34.0) | ProseMirrorを直接組み合わせる方法では、拡張とReact側の接続を試作側で保守する必要がある |
| A · `@tiptap/pm@3.34.0` | 選択・トランザクション・履歴を扱うProseMirror群の公式窓口。coreとreactがこの版をpeer指定する（I1〜I4、H1） | MIT。Tiptap公式が11月13日に公開。[npmメタデータ](https://registry.npmjs.org/@tiptap%2fpm/3.34.0) | ProseMirror各パッケージの個別追加はTiptapのpeer要求を満たす代替にならず、二重解決時の版整合も必要になる |
| A · `@tiptap/react@3.34.0` | 既存と同じReact上で `useEditor` と `EditorContent` を使い、IME中の再描画とモード切替を試す（I1〜I4） | MIT。11月13日公開。React・React DOM 19をpeer範囲に含む。[npmメタデータ](https://registry.npmjs.org/@tiptap%2freact/3.34.0) | コアをReactから手動で初期化・破棄する方法では、独自の接続処理がフォーカスや再描画の試験結果に影響する |
| A · `@tiptap/starter-kit@3.34.0` | 段落、見出し、リスト、リンク、コード、Undo/Redoを提供する（I3、H1〜H3）。見出しは2・3に限定し、引用・水平線・打消線・下線など試験仕様外の表現は無効化する | MIT。11月13日公開。v3にはLinkとUndo/Redoを含む。[パッケージ](https://registry.npmjs.org/@tiptap%2fstarter-kit/3.34.0) · [公式の同梱一覧](https://tiptap.dev/docs/editor/extensions/functionality/starterkit) | 個別の拡張だけを追加すると未使用分を減らせる。試作では公式の組合せを固定し、製品化時に必要な拡張と配信量を再評価する |
| B · `parse5@8.1.1` | ソースの構文エラーと入力位置を取得し、Tiptapへ渡す前に元のタグ・属性を照合する（H4）。許可リスト・URL・JSONの検証は試作側で行う | MIT。8.1.0（11月1日）から8.1.1（11月7日）へ更新。[npmメタデータ](https://registry.npmjs.org/parse5/8.1.1) · [位置情報とエラーのAPI](https://parse5.js.org/interfaces/parse5.ParserOptions.html) | 標準DOMParserやTiptap取り込み後のJSONだけでは、HTMLとして補正された箇所の元位置を保証できない。独自のHTML字句解析器の保守も避けられる |

**保守・互換性。** Aの4件は同一の公式リポジトリで保守され、3.33.1（11月10日）、3.34.0（11月13日）が連続して公開された。申請5件とも選定版にnpmのdeprecated指定はない。現行WebのNext.js 15.5.29、React・React DOM 19.0.4、既存lockのReact型定義19系を基準にpeerを解決した。実機での動作確認は§7に従う。[Tiptapリリース](https://github.com/ueberdosis/tiptap/releases/tag/v3.34.0) · [公式Next.js構成](https://tiptap.dev/docs/editor/getting-started/install/nextjs) · [parse5の保守元](https://github.com/inikulin/parse5)

**推移依存とライセンス。** npm 11.20.0の依存解決器で上記の基準構成とA+B追加後を比較した。追加は直接5件・推移48件の計53件（パッケージ名・版の組）。Tiptap公式28件、ProseMirror群13件、その他12件で、React連携のoptionalなメニュー依存も含む。登録ライセンスはMIT 52件、BSD-2-Clause 1件。後者はparse5が使う `entities@9.0.0` で、Node.js 20.19以上が必要になる。MIT・BSDの著作権表示とライセンス文を同梱時に保持する。2026-11-20に追加53件をnpm公開アドバイザリAPIへ照会した結果は該当0件。解決時期で推移版は変わり得るため、承認後のlockfileとこの内訳を照合し、実際に固定した版で監査結果をEvidenceに残す。[ProseMirrorの配布元](https://github.com/ProseMirror) · [entitiesの配布情報](https://registry.npmjs.org/entities/9.0.0) · [npmのアドバイザリ照合方式](https://docs.npmjs.com/cli/v11/commands/npm-audit/#bulk-advisory-endpoint)

**承認記録**（本WPのbaseline化は依存追加の判断を含まない）。

| 判断対象 | 状態 | 承認者・日付・根拠 |
|---|---|---|
| A · Tiptap 3.34.0の4件と通常の推移依存 | 承認済み | 利用者、2026-11-20。A・Bとも隔離試作用として明示承認 |
| B · parse5 8.1.1とentities（HTMLソース検証用） | 承認済み | 利用者、2026-11-20。A・Bとも隔離試作用として明示承認 |
| C · `@tiptap/suggestion@3.34.0` | 承認済み | 利用者、2026-11-20。段落先頭のコマンド候補を扱う公式ユーティリティを隔離試作に追加する。MIT、既存のcore・pmと同じ公式3.34.0リリース。独自ProseMirrorプラグインで候補の照合・終了を再実装する案と比較して採用。[公式仕様](https://tiptap.dev/docs/editor/api/utilities/suggestion) |

## 4. Scope / Allowed Paths

- `evidence/WP-P3-KNWUI-061/`（合成記事、再現可能な隔離試作、専用package.json・lockfile、結果）
- `docs/planning/06_WorkPackages/P3_Knowledge/WP-P3-KNWUI-061.md`
- `docs/planning/07_ADR/ADR-0030_Knowledge_Rich_Text_Editing.md`
- `docs/planning/07_ADR/07.0_ADR_Index.md`
- `docs/planning/MANIFEST.md`

## 5. Out of Scope

本番アプリの依存追加・API・Migration・公開権限は後続の実装WPが扱う。組織別テンプレートの管理画面も後続とする。段階1では手順テンプレートを合成入力の一つとして使う。

## 6. Deliverables

隔離試作は現行Webと同じNext.js・Reactで起動する。下書き保存、再読込、プレビュー、レビュー操作の回数を観測できるフォームを用意する。HTML取り込みとサーバー側の文書検証を個別に呼び出せるようにする。§7の結果表、再現手順、比較用の期待データと実測値、採否勧告を§8の場所にまとめる。

## 7. Acceptance Criteria

### 日本語IME（I1〜I4）

2026-11-20、利用者の判断で今回の実機確認 I1〜I5 は全環境でスキップし、未判定と記録する。以下は再実施時の手順である。対象環境は Windows・Edge・Microsoft IME、macOS・Safari・日本語入力、iPhone実機・Safari・日本語かなキーボードの3つとする。各行を各環境で新しい下書きから3回実施する。PCは候補選択とEnter、iPhoneは候補タップと確定操作を使う。変換中と確定直後の双方を観測する。

| ID | 執筆担当が行う操作 | 合格条件 |
|---|---|---|
| I1 確定 | 段落の「前後」の間で「へんこう」を入力し「変更」を選んで確定。続けて本文に「済」を入力する | 本文は「前変更済後」の1段落。確定操作で改段落・保存・レビューが発生せず、後続入力が確定文字の直後に入る |
| I2 候補変更と取消 | 手順リストの「手順」の末尾で「かくにん」を入力。候補を変更した後、未確定の読みをすべて取り消す。続いて同じ位置で「確認」を確定する | 取消後は元の「手順」1項目に戻り、確定後は「手順確認」1項目。余分な文字・リスト項目・送信はいずれも0件 |
| I3 編集履歴 | 見出し「設定」と手順2項目を用意する。2項目目の選択文字「旧」を「更新」に変換して置換し、編集画面の「元に戻す」で置換前まで戻し、「やり直す」で再適用する | 置換前後の文書がそれぞれ期待値と一致する。見出し、1項目目、2項目目の前後の文字と順序を保持する。保存・再読込後も同じ |
| I4 フォーカスと直接編集 | ビジュアルで変換中にHTML切替を操作する。その結果を記録して新規下書きに戻り、ソース中の段落の「前後」の間で「変更」を変換し、「適用」を操作する | 変換が継続中なら操作を保留し、OSが先に確定した場合は確定文字を1回だけ取り込む。未確定の読みを適用しない。明示的な適用後の段落は「前変更後」。保存・レビュー回数は0 |

IME試験では貼り付けや合成イベントだけの結果を合格に数えない。I2の取消キーやタップ手順は各IMEに合わせ、使った操作を記録する。

### HTML往復編集（H1〜H6）

基準入力は、見出し2・3、段落、太字・斜体、日本語を含む入れ子リスト、HTTPSリンク、インラインコード、2行のコードブロックを含む合成手順書とする。リンクにはクエリ2個、コードには行頭空白2個と文字列 `<設定値>` を含める。文書の期待値（ノード、順序、文字列、マーク、リンク先）を試作の出力とは独立に手書きし、JSONと公開相当の表示の両方を比較する。

| ID | 操作 | 合格条件 |
|---|---|---|
| H1 往復の安定性 | 基準入力から「ビジュアル → HTML → 適用」を3周し、保存・再読込する | 毎周の文書が期待値と一致。見出しレベル、リストの深さ・順番、強調範囲、リンク先、コードの空白・改行が一致し、1周目以降の出力HTMLも安定する |
| H2 両方向の編集 | ソースで2番目の手順を挿入しリンク先を変更。適用後にビジュアルで3番目の手順を太字にし、ソースを再度開く | リスト件数が1増え、リンク先と強調は指定位置だけが変わる。画面、再出力したHTML、保存後のプレビューが編集後の期待文書と一致する |
| H3 正規化 | 同じ文を `b/i` と `strong/em` で入力し、リンク属性の引用符、文字参照の表記も変えて適用する | 同じ期待文書、同じ正規化HTMLになる。コード内の字下げ・改行、リンク先のクエリ値、本文中の文字としての山括弧は保持する |
| H4 拒否と復帰 | 個別に、未対応の figure 要素、許可外属性、許可外URL方式、終了していない引用符をソースに入力して適用。無効な文書ノードとリンクをサーバー検証にも直接渡す | 入力ごとに該当箇所と理由を日本語で特定できる。未適用ソースは保持され、適用済みの文書・プレビュー・保存回数は変わらない。サーバーも不正な文書を拒否する。修正後に再適用できる |
| H5 取消・未保存 | ソースを変更し「取消」、再度変更して保存・レビューを試す。明示的に「適用」した後で保存、再読込する | 取消で直前のビジュアル文書に戻る。未適用ソースがある間は保存・レビューが0件。適用後は未保存を示し、保存操作1回で下書きが1件保存される |
| H6 旧本文・テンプレート | 旧本文 `入力値は <設定値>`をテキストとして開く。別に「対象者／手順／完了確認」の合成テンプレートから下書き2件を作り、1件だけ編集する | 山括弧を含む全文を再表示できる。編集した下書きだけが変わり、原本ともう1件は元の期待文書と一致する |

**操作性（U1）** PCのキーボードだけでビジュアル編集・ソース編集・適用・取消・保存を完了できる。375 CSS px幅で各ボタンが表示範囲に収まり、ソースのエラーから入力箇所へ戻れる。両テーマの画面とaxe結果を保存し、新規のserious・critical違反を0件とする。

### スラッシュコマンド（S1〜S4・I5）

| ID | 操作 | 合格条件 |
|---|---|---|
| S1 | ビジュアルの段落先頭で半角 `/` を入力し、候補を絞り、矢印・Enterまたはクリックで選ぶ | 見出し2・見出し3・番号付き手順・箇条書き・コードブロック・表の6候補を選択できる。入力したコマンド範囲だけを置き換え、本文入力を継続できる。保存・レビューは各0回 |
| S2 | Escで閉じ、本文中・URL・インラインコード・コードブロック・HTMLソースで半角 `/` を入力する | Escは入力を保持。対象外では候補が開かず文字が残る。ソースへの切替で候補が閉じる |
| S3 | 表以外の各コマンドで作ったブロックに日本語本文を入力し、HTMLを3往復して保存・再読込する | 5種すべてで、期待したタグ・本文・文書構造と公開プレビューが一致する。候補や入力済みコマンドは混入しない |
| S4 | PC・375pxで候補を開いて選択状態と配置を確認する。合成イベントで変換中のEnterとキーコード229を送る | 候補は表示領域に収まり、キーボードの選択状態を取得できる。変換確定相当のイベントではコマンド・保存・レビューが実行されない |
| I5（実機） | `/てじゅん` を「手順」に変換する。PCは候補確定のEnterと次のEnter、iPhoneはかな候補の確定とメニューのタップを分ける | 最初の操作で「/手順」の文字だけが確定し、次の操作で番号付き手順が1件できる。続けて本文を入力でき、保存・レビューは0回。I1〜I4と同じ必須3環境で各3回、録画・文書・操作回数を記録する |

### 表の挿入と編集（T1〜T4）

| ID | 操作 | 合格条件 |
|---|---|---|
| T1 | 本文の段落先頭で `/table` または `/表` を選び、列見出し・データセルを編集する。HTMLでセルを変更し3往復後に保存・再読込する | 初期は2列×3行（見出し1行・本文2行）。前後の本文、全セルの内容・順序・見出し・書式がJSONとプレビューで一致する。375pxで表を操作でき、axeの新規serious・critical違反は0件 |
| T2 | 列数の異なる行と未対応の結合属性をソース・直接JSONで適用する | ソースと元文書を保持して理由を表示し、サーバーは422を返す。正しい表に修正して再適用できる |
| T3 | セルを選び、ビジュアル編集のみで行の上下・列の左右への挿入と選択行・列の削除を行い、入力を続ける | 対象の表だけを変更し、既存の見出し・本文・書式・前後の段落を保持する。3回のHTML往復と保存・再読込後に期待JSON・HTMLが一致する |
| T4 | 編集位置を別のセル・表・通常段落に移し、キーボード操作、Undo/Redo、残り1行・1列の削除制限を確認する | 選択に応じて対象が切り替わる。最後の行・列は削除できず、1操作単位で取り消せる。375pxでも全操作に到達でき、axeの新規serious・critical違反は0件 |

### 選択書式とブロック移動（F1・D1・D2）

| ID | 操作 | 合格条件 |
|---|---|---|
| F1 | 文字を選択し、選択位置のメニューで太字・斜体・インラインコードを切り替える | 選択範囲だけに適用し、選択解除・ソース切替で閉じる。各アイコンに日本語の操作名がある。表の既存操作も維持し、HTML3往復・保存・再読込で内容と書式が一致する |
| D1 | 本文直下の段落をハンドルで上下にドラッグし、キーボードでも移動・取消を操作する | 段落を文書単位で移動し、書式・表・リストの内容を保持する。移動はUndo/Redoできる。画面の操作部品はHTMLに混入せず、両エンジンでHTML3往復・再読込後も順序が一致する |
| D2 | 見出し2・3、箇条書き・番号付きリスト、コードブロック、表をそれぞれ本文直下のハンドルで移動する | 各移動で指定したブロックだけが位置を変える。見出し階層、入れ子リスト、コードの字下げ・改行、表の見出し・セル・書式が保持される。移動後の編集位置、取消・Undo/Redo、キーボード操作、HTML3往復・保存再読込を両エンジンで確認する |

**採否の読み方** 今回の隔離試作では S1〜S4、H1〜H6、U1、T1〜T4、F1・D1・D2 の両エンジンでの合格を技術判定に用いる。I1〜I5 の実機入力品質は未判定のまま採否レビューに明記する。データ欠落・誤送信・未検証内容の表示・権限境界への影響を含め、必須条件に失敗したら採用を見送り、修正後に該当試験と往復試験を再実施する。必須環境の欠落や証跡不足は保留。失敗・保留も検証結果として残す。

## 8. Verification and Evidence

`evidence/WP-P3-KNWUI-061/<YYYYMMDD-HHMM>/` に次を格納する。

- 環境表にコミットSHA、OS・端末・ブラウザ・IMEの名称と版（OS同梱時はOSビルド）、画面幅、各パッケージの固定版、実行日時、再現コマンドを記す。
- 結果表は試験ID・環境・試行番号・期待値・実測値・合否・証跡への相対パスを持つ。IMEは候補表示から確定後までの録画と、文書スナップショット・フォーム操作回数を対にする。iOSの画面幅は実測し、375pxのレイアウト検査と別に記す。
- HTML試験は元ソース、期待文書、各周の出力HTML・実測文書、差分、サーバー検証結果を残す。U1は画面、キーボード操作記録、axe結果を残す。記事執筆担当の実操作確認とSecurity Reviewerの判断を個別に記録する。

## 9. Security and Audit

[[02.14_Threat_Model]] T-27に対応する。入力HTMLは検証後に構造化し、許可済みノードだけをプレビューする。試作は合成記事とローカル環境に限定する。証跡は専用IME辞書またはテスト用プロファイルで採取し、個人の変換履歴・認証情報を録画しない。製品への書込みと業務監査イベントは発生しない。

## 10. Rollback / 失敗時の扱い

Migrationなし。試作を停止して隔離作業領域を破棄できる。判定に使った固定版、入力、差分はEvidenceに保持する。見送り時は失敗した操作と影響範囲をADRの再検討事項に記す。

## 11. Codex app Prompt

[[03.4_Knowledge_Requirements]]、[[03.13_UX_Accessibility_Requirements]]、[[04.16_Test_Strategy]]、[[ADR-0003_PostgreSQL_System_of_Record]]、[[ADR-0027_Browser_Security_Headers]]、本WPの順に正本を確認する。§3を満たした後、固定fixtureと期待値を先に作る。§4の範囲で試作し、§7の実測と§8の証跡を照合する。人間の実機入力・承認が未取得なら、その項目を保留として報告する。

## 12. Definition of Done

- [ ] 依存の承認記録、試作の再現手順、全必須ケースの判定・根拠を保存した。
- [ ] 執筆担当の確認とセキュリティに関する人間レビューを記録し、採用または見送りの理由をADRへ返した。未検証項目は保留として残す。
- [ ] §13に変更ファイル、コマンドと結果、各基準の証跡、Migration・互換性・セキュリティ影響、未解決事項を記録した。

## 13. Execution Log

| Date | Actor | Commit/PR | Result | Evidence | Notes |
|---|---|---|---|---|---|
| 2026-11-20 | Codex | — | 検証計画を起票 | — | 試作・実機試験・採否判定は未実施 |
| 2026-11-20 | Codex | — | 利用者の指定でWPをbaseline化。§3.1に依存追加申請を記載 | §3.1の版指定・配布元・依存解決結果 | A・Bとも承認待ち。試作は未着手 |
| 2026-11-20 | 利用者／Codex | cc1319e | A・Bを隔離試作用として承認。HTML検証H1〜H6は両エンジンで12/12合格。U1も両エンジンで合格 | [実行記録・ケース別証跡・実機確認票](../../../../evidence/WP-P3-KNWUI-061/20261120-0944/README.md) | I1〜I4の3環境×3回および人間によるセキュリティレビュー待ち。採否保留 |

- 変更ファイルは `evidence/WP-P3-KNWUI-061/prototype/` の試作、fixture、実行コード、専用manifest・lockfile（全11ファイル）と、日時別の結果一式、本WP・ADR案・索引・Vault Manifest。製品側Migrationなし。旧テキスト・テンプレートは合成データで互換を確認した。
- 試作ディレクトリで `npm ci --ignore-scripts --no-audit --workspaces=false`、`NEXT_TELEMETRY_DISABLED=1 npm run build`、`CHROME_CHANNEL=chrome npm run verify -- ../20261120-0944` に成功。ルートで `npm run check:all` が通過。
- `npm audit --json --workspaces=false` は終了コード1。追加依存53件に該当0件、基盤にNext.js（moderate）とPostCSS（high）の指摘がある。ソース検証・API入力検証は§7 H4の範囲で確認した。実機・人間レビューは未取得。試作停止で切り戻せる。

### スラッシュコマンドの追加検証（2026-11-20）

依存Cを利用者が隔離試作向けに承認。試作ソースは `52fedef`。変更ファイルは専用package.json・package-lock.json、slash-commands.js、app/page.jsx、app/style.css、verify.mjs、verify-slash.mjs、本WP・ADR案・Manifest、日時別の証跡。Migrationなし。保存形式は既存スキーマのまま。切戻しは隔離試作の変更を戻して再ビルドする。

- 試作ディレクトリで `npm ci --workspaces=false --ignore-scripts --no-audit`、`NEXT_TELEMETRY_DISABLED=1 npm run build`、`CHROME_CHANNEL=chrome npm run verify -- ../20261120-0958`。S1〜S4、H1〜H6、U1が両ブラウザで合格（計22件）。ルートで `npm run check:all` を検査。
- 新規依存1件、既存依存の版・integrity変更0件。`npm audit --json --workspaces=false` は既存Next.js／PostCSSの指摘で終了コード1。外部コマンド実行や製品APIへの接続はない。
- I5は実機3環境×各3回とも未実施。既存I1〜I4と人間レビューも保留。[HTML往復・実機確認票・画面](../../../../evidence/WP-P3-KNWUI-061/20261120-0958/README.md)

### macOS Safariの実機確認準備（2026-11-20）

試作 `501511a` に、I1〜I5を各3回実施する [Safariの記録票](http://127.0.0.1:36161/ime) を用意。試行専用下書き、開始位置、I4前後半、本文・表示・操作回数のスナップショット、観察メモ・録画参照・手動判定、全15枠のJSON書き出しに対応する。初期文書の読込みをUndo履歴から除外した。[操作手順・実行環境・記録の保存先](../../../../evidence/WP-P3-KNWUI-061/20261120-1041/README.md)

- 試作ディレクトリで `NEXT_TELEMETRY_DISABLED=1 npm run build`、`node verify-ime-sheet.mjs`。隔離したWebKitセッションで全5開始状態と記録の保存・再読込・書き出しを確認。既存の `CHROME_CHANNEL=chrome npm run verify -- <一時出力先>` で両エンジンを検証。
- 実機操作は未実施（このMac 0/15）。本準備は候補ウインドウの挙動・採否のEvidenceに算入しない。人間のセキュリティレビュー待ち。新規依存・Migrationなし。記録は試作の同一オリジンのlocalStorageと手動書き出しに限定する。

### 表のスラッシュコマンドとIME実機試験の扱い（2026-11-20）

利用者がI1〜I5の追加実施をスキップすると判断した。今回は全環境で未判定とする。過去の記録票はそのまま参照できる。

- 試作 `d0c318f`。変更は `prototype/article-table.js`、`schema.js`、`html.js`、`slash-commands.js`、`app/page.jsx`、`app/style.css`、`verify.mjs`、`verify-slash.mjs`、本WP・ADR案・ADR索引・Manifest・日時別Evidence。
- 試作ディレクトリで `NEXT_TELEMETRY_DISABLED=1 npm run build`、`CHROME_CHANNEL=chrome npm run verify -- ../20261120-1238`。Chromium・WebKitそれぞれH1〜H6、S1〜S4、U1、T1・T2が合格。表は両方向の編集、3往復・再読込、拒否時の文書保持、直接JSON検証、375px・1440pxでの表示とaxeを確認した。[結果・再現手順・画面](../../../../evidence/WP-P3-KNWUI-061/20261120-1238/README.md)
- Migration・依存追加なし。旧下書きはそのまま読める。セキュリティ影響は隔離試作の許可リストに表構造と列見出し属性を追加したこと。試作を戻すときは表入り下書きのHTMLを先に書き出し、旧版を再ビルドする。旧版は表ノードを読み込めない。製品への採否・人間によるセキュリティレビューは未決。

### 選択セルからの行・列操作（2026-11-20）

- 隔離試作 `d9a2593`。対象は `prototype/article-table.js`、`table-controls.jsx`、`app/page.jsx`、`app/style.css`、`verify.mjs`、`verify-table-edit.mjs`、本WP・ADR案・Manifestおよび日時別Evidence。選択セルと操作ボタンはエディタ内だけに表示する。
- 試作で `NEXT_TELEMETRY_DISABLED=1 npm run build`、`CHROME_CHANNEL=chrome npm run verify -- ../20261120-1250`。H1〜H6、S1〜S4、U1、T1〜T4はChromium・WebKit各15件が合格。T3は6操作・HTML3往復・保存再読込、T4は複数表での選択・キーボード入力・Undo/Redo・削除制限を実測。両幅の画面とaxe結果を保存した。ルートで `npm run check:all` を実施。[実行記録・結果・画面](../../../../evidence/WP-P3-KNWUI-061/20261120-1250/README.md)
- Migration・依存追加なし。セキュリティ影響なし。表の保存形式・HTML許可範囲・サーバー検証の変更なし。切戻しは直前の表対応版を再ビルドし、既存形式の下書きを読み込む。実機IMEはスキップ・未判定、製品への採否は引き続き人間レビュー待ち。

### 選択書式・段落移動・アイコン（2026-11-21）

- 試作 `39fb4a1`。変更は `prototype/app/{page.jsx,style.css}`、`icon.jsx`、`public/editor-icons.svg`、`selection-menu.jsx`、`paragraph-handles.jsx`、`table-controls.jsx`、`slash-commands.js`、`verify-editor-tools.mjs`、`verify.mjs`、本WP・Manifestと日時別Evidence。
- 試作で `NEXT_TELEMETRY_DISABLED=1 npm run build`、`CHROME_CHANNEL=chrome npm run verify -- ../20261121-0855`。H1〜H6、U1、S1〜S4、T1〜T4、F1、D1はChromium・WebKitで各17件合格。F1は選択書式と表アイコン、D1はポインターとキーボードによる段落移動・履歴・取消を確認した。両方でHTML3往復と保存・再読込後を手書きの期待値と照合した。[検証表・画面](../../../../evidence/WP-P3-KNWUI-061/20261121-0855/README.md)
- Migration・依存追加なし。セキュリティ影響なし。段落移動はエディタ内の既存ノードを使う。HTML許可範囲・保存形式は同じ。直前の表編集版を再ビルドして切り戻せる。I1〜I5実機はスキップ・未判定、製品採否の人間レビューは未決。

### 見出し・リスト・コード・表のブロック移動（2026-11-21）

- 隔離試作 `22316b4`。変更は `prototype/block-handles.jsx`（旧 `paragraph-handles.jsx`）、`app/page.jsx`、`app/style.css`、`verify-editor-tools.mjs`、`verify.mjs`、本WP・Manifestと日時別Evidence。
- 試作で `NEXT_TELEMETRY_DISABLED=1 npm run build`、`CHROME_CHANNEL=chrome npm run verify -- ../20261121-0927`。D2の全対象を両エンジンでドラッグし、各移動の文書・HTML・編集位置が一致。取消・履歴・HTML3往復・保存再読込に合格。H1〜H6、U1、S1〜S4、T1〜T4、F1、D1も両エンジンで合格。[結果と画面](../../../../evidence/WP-P3-KNWUI-061/20261121-0927/README.md)
- 依存追加・Migrationなし。セキュリティ影響なし。既存の文書ノードを並べ替え、保存形式とHTML許可範囲を維持した。切戻しは直前の段落ハンドル版を再ビルドする。実機IMEはスキップ・未判定、製品採否の人間レビューは未決。

### 利用者の受入と製品統合前の照合（2026-11-21）

利用者が操作仕様を受け入れ、SOLVIへの組み込みを依頼した。採用対象は `22316b4`。Security Reviewerの判断は未記録。既存の試作向け依存承認と今回の製品化依頼を区別して記録する。

- 製品のWeb workspaceの依存解決を一時コピーで実測。54パスが増え、既存版変更0件。製品依存の監査は前後とも0件。実行コマンド、ライセンス、版別保存・復元・表示経路は[製品統合前確認](../../../../evidence/WP-P3-KNWUI-061/20261121-0935/README.md)に記録した。
- 本WP・ADR案・ADR索引・Manifest・Evidenceを更新した。技術試験の記録はH1〜H6、U1、S1〜S4、T1〜T4、F1、D1、D2。実機IMEは未判定。今回は製品コード・Migration・依存変更なし。製品側の保存・互換性およびセキュリティレビューを後続で扱う。
