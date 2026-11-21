---
project: "SOLVI"
doc_id: "ADR-0030"
title: "Tiptap 3によるナレッジ記事の編集と本文形式"
category: "07_ADR"
type: "adr"
status: "draft"
version: "0.5.0"
created: "2026-11-20"
updated: "2026-11-21"
owner: "SOLVI Product Team"
tags: ["adr", "knowledge", "editor", "security"]
source_of_truth: false
implementation_status: "not-started"
---

# ADR-0030 Tiptap 3によるナレッジ記事の編集と本文形式

## Status

**利用者による操作仕様の受入済み、セキュリティの採否レビュー待ち（2026-11-21）**。利用者は試作の実装を受け入れ、SOLVIへの製品統合を依頼した。対象は試作ソース `22316b4`。日本語IMEの実機結果はスキップ・未判定。Security Reviewerによる判断と本文形式の採否確定は未記録。[製品依存と保存経路のレビュー資料](../../../evidence/WP-P3-KNWUI-061/20261121-0935/README.md)

## Context

現行の `KnowledgeEditor.tsx` は本文を最大20,000文字のテキストとして扱う。PostgreSQLの `knowledge_version` は版ごとに不変で、APIはレビュー・公開・復元でも本文を複製する。依頼者向け検索・抜粋は公開版の本文を使う。記事作成画面を変更すると、閲覧者に表示される版、旧記事の文字列、過去版の復元にも影響する。根拠は [[03.4_Knowledge_Requirements]]、[[WP-P3-KNWUI-060]]、`db/migrations/0025_knowledge.sql`、`services/api/src/modules/knowledge/`（調査時のmainは `1af5527`）。

担当者は日本語IMEで手順を書き、必要な箇所をHTMLで直し、テンプレートから記事を起こす。TiptapはHTMLをスキーマに沿った文書へ取り込むため、未対応要素が消えた後の文書だけでは、入力時の欠落を検出できない。候補選択中のEnterやフォーカス移動も、Webの自動操作だけでは評価しきれない。この2点を採否の中心に置く。[Tiptapのスキーマ](https://tiptap.dev/docs/editor/core-concepts/schema)

## Decision

次の構成を提案する。

1. **編集エンジン**はセルフホストのTiptap 3 OSS版とする。React連携、ProseMirror、本文に必要な拡張に絞る。最初の試作で実際の直接・推移依存、固定バージョン、ライセンス、更新履歴、既知の保守上の懸念を記録する。エディタは編集画面だけで読み込み、閲覧者用の表示は静的な部品で構成する。[公式リポジトリ](https://github.com/ueberdosis/tiptap) · [Next.js導入手順](https://tiptap.dev/docs/editor/getting-started/install/nextjs) · [リリース履歴](https://github.com/ueberdosis/tiptap/releases)
2. **本文で表せる内容**は、段落、改行、見出し2・3、太字、斜体、順序付き・順序なしリストとその入れ子、リンク、インラインコード、コードブロック、各行の列数が等しい表とする。記事タイトルが見出し1を担う。初版のリンクは絶対HTTPS URLを許可し、利用者が指定できるリンク属性は `href` のみとする。太字・斜体の別名、文字参照、属性の引用符は正規化する。コード内の空白・改行とリンク先の値は保持する。
3. **HTMLソース**は本文断片を直接編集できる独立した入力欄とする。「適用」で元ソースを検査し、エラーなら入力と直前の文書を保持して箇所・理由を示す。入力の欠落を伴う構文補正・未対応タグ・属性はこの段階で拒否する。貼り付け、テンプレート、ソース適用、API入力に同じ文書制約を適用する。未適用の変更がある間は保存・レビューを保留する。採用条件は意味の往復と正規化後の安定性であり、HTML原文の字面を保つ用途は別途判断する。
4. **永続化の候補**は形式版付きの構造化JSONとする。製品導入時は記事版と同じPostgreSQLトランザクションで保存し、その版からサーバーが導出したプレーンテキストを `body` に保持する。検索・抜粋・既存読み取りに使い、検索文字列を独立した編集対象にしない。可視本文20,000文字の数え方（絵文字・改行を含む）とJSONの容量・深さ上限は、現行Web/API/DBの差を考慮して後続WPで境界値を決める。[Tiptapの保存形式](https://tiptap.dev/docs/editor/core-concepts/persistence)
5. **テンプレート**は本文と同じ形式で管理し、選んだ版の本文を新しい下書きに複製する。閲覧範囲は作成画面で明示する。テンプレートを改訂・廃止しても、作成済みの記事に変更は波及しない。今回の検証では操作手順のひな形を使う。標準テンプレートの提供と組織別管理は各段階のWPで扱う。

## Consequences

- 担当者・レビュー担当・依頼者が同じ本文構造を見る。表現差を機械照合でき、過去版・テンプレートにも同じ表示規則を適用できる。
- SOLVIがツールバー、日本語入力中の状態管理、元HTMLの検証、静的レンダラー、形式版の互換性を保守する。エディタ拡張を更新するたびに同じ記事で再検証する。セル結合・画像・任意CSSが必要になれば、データ形式と表示・安全性を併せて再審査する。

## Rejected Alternatives

| 比較案 | 今回の判断理由 |
|---|---|
| TinyMCE | 基本のソース編集を備え、実装量を抑えられる。セルフホストのライセンス選択と公式テンプレートの有償条件が導入判断に加わる。Tiptapで操作性を満たせない場合の再比較候補。[Code](https://www.tiny.cloud/docs/tinymce/latest/code/) · [ライセンス](https://www.tiny.cloud/docs/tinymce/latest/license-key/) · [Templates](https://www.tiny.cloud/docs/tinymce/latest/advanced-templates/) |
| CKEditor 5 | 基本のソース編集に対応するが、取り込み後に文書が正規化される点は同じ。GPLまたは商用ライセンス、公式テンプレートの提供条件を含めて評価する必要がある。[ソース編集](https://ckeditor.com/docs/ckeditor5/latest/features/source-editing/source-editing.html) · [ライセンス](https://ckeditor.com/docs/ckeditor5/latest/getting-started/licensing/license-and-legal.html) · [Templates](https://ckeditor.com/docs/ckeditor5/latest/features/template.html) |
| Lexical | MITでReactとHTML入出力に対応する。今回の範囲では、記事の構造を宣言するスキーマとNext.js向け公式手順を評価してTiptapを優先した。[Lexical公式](https://github.com/meta/lexical) |
| HTML原文を保存し表示 | 原文の保持には有利だが、閲覧・復元など各経路に安全な表示処理が必要になる。過去のプレーンテキストとの識別も必要で、直接編集だけでは採用理由にならない。 |

## Security Impact

[[02.14_Threat_Model]] T-27、[[ADR-0027_Browser_Security_Headers]] を適用する。ソースは未信頼の文字列として保持し、検証前にライブDOMへ挿入しない。サーバーは直接送られたJSONもノード・マーク・属性・URLの許可リストで検証する。プレビューと公開相当画面は許可済み文書から同じ描画規則を使う。組織境界、管理者による公開、版競合の判定、本文を含めない監査記録は既存のナレッジ境界に従う。[[ADR-0015_Organization_Isolation_and_RLS]]、[[ADR-0009_Append_Only_Audit]] を参照する。

## Operational Impact

編集エンジンの読込失敗時は保存操作を止め、保存済みの版を引き続き読めるようにする。製品導入時は、読取対応を先行配布してから新形式の書込みを有効にする。障害時は書込みを停止して読取互換を維持する。

## Migration Impact

段階1は隔離試作のみでMigrationはない。製品導入時は追加型Migrationを別WPで設計する。既存の本文はテキストとして読む。過去の不変版を一括変換せず、編集によって新しい下書きを作る時点で形式を明示する。レビュー・公開・復元は元版の形式を引き継ぎ、チケットの引用は既存の記事ID・版を指し続ける。旧形式の書込みクライアントによる書式消失、新形式を含むDBでのロールバックを互換試験に含める。

## Verification

判定表と必須環境は [[WP-P3-KNWUI-061]] §7、証跡は同§8を参照する。H1〜H6、U1、S1〜S4、T1〜T4、F1・D1・D2がすべて基準を満たし、人間が証跡を確認した場合に採用を決定できる。入力欠落、意図しない保存、無効なソースの黙示的な適用は見送り。I1〜I5は利用者の判断でスキップし、実機品質は未判定として扱う。採否の記録には試作の固定版・実施環境・失敗したケース・証跡・判定者・日付を添える。

隔離試作 `cc1319e` でH1〜H6はChromium・WebKitとも合格した。U1も両エンジンで通過した。I1〜I4は必須3環境の実機証跡が未取得で、執筆担当・Security Reviewerの確認が残る。依存監査でNext.js／PostCSSの指摘も記録した。[検証記録と実機確認票](../../../evidence/WP-P3-KNWUI-061/20261120-0944/README.md)

スラッシュコマンドの隔離試作 `52fedef` では、5項目を既存本文形式に変換してHTML往復・再読込できた。S1〜S4とH1〜H6・U1は両ブラウザで合格。日本語変換候補とコマンドの確定順序（I5）は当時未実施。[検証記録](../../../evidence/WP-P3-KNWUI-061/20261120-0958/README.md)

表対応の隔離試作 `d0c318f` は承認済みのTiptap拡張機構で実装した。挿入時は2列×3行で、列見出しを `th scope="col"` として保持する。セルは段落・インライン書式を扱い、列数の不一致と結合属性は拒否する。T1・T2および既存の技術試験はChromium・WebKitで合格した。2026-11-20の利用者判断でI1〜I5の追加実施はスキップした。製品への採否は人間レビューに残す。[表の検証記録](../../../evidence/WP-P3-KNWUI-061/20261120-1238/README.md)

隔離試作では選択セルの上下に行、左右に列を挿入し、その行・列を削除できる。既存の表ノードを使い、文書形式とHTMLの許可範囲は従来どおり。最後の1行・1列を保護する。[ビジュアル編集とHTML往復の検証](../../../evidence/WP-P3-KNWUI-061/20261120-1250/README.md)

## Follow-up

採用後は、段階2で保存・旧版互換・認可、段階3で製品の編集・ソース適用、段階4で標準テンプレートと記事作成から公開検索まで、段階5で組織別テンプレート管理を個別WP化する。主要依存の更新、許可するタグ・属性・URL範囲の拡張、本文形式版の変更時は、影響する採用試験を再実施する。
