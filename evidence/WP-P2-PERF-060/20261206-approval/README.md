# WP053 承認入力(再作成) / WP-P2-PERF-060

**承認**: 2026-12-06、Product Owner が本承認入力とその根拠を承認した(WP-P2-PERF-060 の §13 に記録)。

失われた旧承認 `evidence/WP-P2-PERF-053/20261006-approval/` は復元できない
(backup ref・origin/main・git object DB の全 blob を走査して不在を確認)。
そこで **現行コミット基準で作り直し**、実際に静的証明を1回通してから承認した。

## 生成物

| ファイル | 内容 | SHA-256 |
|---|---|---|
| `corpus.json` | 固定コーパス(32 documents / 32 keywords / 10 additionalPairs) | `bfb7a59270bc187d4aa50bc4d5d75bb3bf586b11f43bf54e424b9f20eddbc746` |
| `sources.json` | 証明が依存する12のソース成果物 | `47ff85383005d0264af5952bb3be4db2d1ba1d0bf396f59cad2eedfed966b44a` |
| `inputs.json` | 上記の束縛・規則・evidence 在庫 | `a98e4fa6a219d37311114a104400cd9a3c3ef2c330cab62700186541586160df` |

- `inputs.json` の `priorEvidence`: 2,613 ファイル / `fd079e8def1b62a5fe5ce49e034cf142935eed1fceb2735e8944303a36f4a57e`
- `rules`: `docs/planning/AGENTS.md`
- 除外: `evidence/WP-P2-PERF-053` と `evidence/WP-P2-PERF-060/20261206-approval`(このディレクトリ)。
  承認ディレクトリを除外するのは、**承認の生成物が在庫を変えて自分自身を無効にしない**ため。

## コーパスの作り方(決定的)

```bash
node tools/performance/build-search-static-approval.mjs
```

- documents: 32件(ASCII 16件・日本語 12件・境界用 4件)。並びも固定。
- keywords: 32件(出現する語・3文字未満の語・**どの document にも現れない語**・日本語)。
- additionalPairs: 10件。**キーワードは3文字以上**に限る(2文字以下は trigram を作れず、
  `required=true` の比較が `candidateUsed=false` で落ちることを実測で確認した)。
- sources: 12ファイル(検索クエリ・可視ポリシー・サービス・認可・マイグレーション・
  証明ツール)。**承認定数を含む CLI 自身は含めない**(生成のたびに自分のハッシュが動くため)。

## 検証(実測)

```text
$ DOCKER_DEFAULT_PLATFORM=linux/amd64 node tools/performance/run-search-static.mjs \
    --output evidence/WP-P2-PERF-053/20261206-approval-run
search-static: valid=true; cleanup=true; adoption=false
```

- corpus: matrix 1,024 / additional 10 / boundary 5 = 1,039 ペア相当
- native cases 57 / boundaries 8 / plans 5 / read-only contexts 19
- `success=true`, `cleanup.success=true`, `authorizationAdoption=false`, `adoptionEstablished=false`
- 所要: 約 3.5 秒(解析本体)。ビルドと DB 準備を含む総時間は約 5 分。

実行レポートは `run/report.json`(ハーネスの出力先は `evidence/WP-P2-PERF-053/<run>` に限られるため、
実行後に本ディレクトリへ写した。`run/fixture-definition.json` も同じ)。

**注記(環境)**: このホストは arm64 のため、固定 digest(amd64)の PostgreSQL は
`DOCKER_DEFAULT_PLATFORM=linux/amd64` で実行する。また後片付けは `ps`/`lsof` でプロセス停止を
確認するため、`ps` を拒否する sandbox では `cleanup=false` になる(証明そのものは成功していても
`valid=false` になる)。CI(amd64)では該当しない。
