# WP-P1-CI-067 検証記録 (20261207-0720)

## 目的

ADR-0032 の方針(公開ポートは `127.0.0.1` 束縛)を CI で固定し、SEC-14 を「適合」として閉じる。

## 検査の設計

- `docker compose config` は使わない: compose の必須変数(`${VAR:?}`)は `.env` 無しでは解決できず、
  CI の静的検査(環境変数を用意しない)では失敗する。見たいのは「記述された束縛アドレス」だけである。
- `ports:` ブロックの `- ...` だけを対象にし、`expose:` は対象外。
- `${VAR:-default}` はコロンを含むため、先に退避してから区切る。

## 実行結果

```text
$ npm run check:ports
OK: 公開ポートはすべて 127.0.0.1 に束縛されています(13 件)

# 束縛を1件外した写し(検査が効くことの確認)
$ perl -pe '$done || s/127\.0\.0\.1:/0.0.0.0:/ and $done = 1' docker-compose.yml > /tmp/ports-test/bad.yml
$ node tools/check_compose_ports.mjs /tmp/ports-test/bad.yml
NG   postgres:21 0.0.0.0:${POSTGRES_PORT:-5433}:5432 はループバックに束縛されていません(束縛: 0.0.0.0)
1 件の公開ポートが 127.0.0.1 束縛ではありません(ADR-0032)。
exit=1

$ npx vitest run tests/unit/check-compose-ports.test.ts
Tests  9 passed (9)

$ npm run check:all
（7 項目すべて OK）
```

## 再判定

`WP-P1-CI-065` の SEC-14 判定を「部分適合(要修正)」→「**適合**」に更新した。
管理ポートはすべてループバックに束縛され、その状態は本WPの検査で固定されている。

## 変更ファイル

- `tools/check_compose_ports.mjs`(新規)
- `tests/unit/check-compose-ports.test.ts`(新規)
- `package.json`(`check:ports` / `check:all`)
- `docs/planning/06_WorkPackages/P1_Foundation/WP-P1-CI-067.md`(新規)
- `docs/planning/06_WorkPackages/P1_Foundation/WP-P1-CI-065.md`(再判定)
- 台帳・RTM・MANIFEST

## セキュリティ影響

検査の追加のみ。公開範囲・認可・RLS・監査・Secret は変更していない。
## レビュー対応(宣言形式の取りこぼし)

`ports:` の書き方で検査をすり抜けられるため、次のように直した。

- `ports: # コメント` をブロック形式として読む
- フロー形式 `ports: ["..."]` を読む
- 解釈できない宣言(裸の `ports: 5433:5432`、ロング形式 `- target: ...`)は**違反として失敗**させる

```text
$ node tools/check_compose_ports.mjs /tmp/ports-test/flow.yml      # ["5433:5432"]
NG   pg:3 5433:5432 はループバックに束縛されていません(束縛: 未指定 = 0.0.0.0)  → exit 1
$ node tools/check_compose_ports.mjs /tmp/ports-test/long.yml      # - target: 5432
NG   pg:4 target: 5432 は形式を解釈できないため検査できません  → exit 1
$ npx vitest run tests/unit/check-compose-ports.test.ts
Tests  14 passed (14)
```
### 追加: インデントなしの並び

YAML は `ports:` と同じ深さに `- ...` を置ける(インデントなしの並び)。
これを取りこぼすと「無い」ことにして通してしまうため、先頭要素の深さを覚えて読むようにした。

```text
$ printf 'services:\n  pg:\n    ports:\n    - "5433:5432"\n' > /tmp/ports-test/indentless.yml
$ node tools/check_compose_ports.mjs /tmp/ports-test/indentless.yml
NG   pg:4 5433:5432 はループバックに束縛されていません(束縛: 未指定 = 0.0.0.0)  → exit 1

$ (ループバック版)
OK: 公開ポートはすべて 127.0.0.1 に束縛されています(1 件)
```

単体テストは **16** に増やした。
### 追加: サービス見出しの末尾コメント

`postgres: # PostgreSQL` のような見出しを認識できず、そのサービスの公開ポートを読み飛ばしていた。
見出しの末尾コメントを許し、**解釈できない見出しは `(unknown)` として失敗**させる(fail closed)。

```text
$ (見出しにコメント + 束縛なし)  → NG pg:4 5433:5432 … / exit 1
$ (見出しにコメント + ループバック) → OK(1 件)
$ (引用符付きの見出し)             → NG (unknown):2 "q-svc": … / exit 1
```

単体テストは **18**。
## 方針変更: YAML の解釈を `yaml` に任せる

手書きの部分パーサで次の4種類の取りこぼしが見つかった(いずれも「無い」ことにして通していた)。

1. `ports: # コメント` の末尾コメント
2. フロー形式 `ports: [...]`
3. インデントなしの並び / 値が次の行に来る並び
4. サービス見出しのアンカー `pg: &pg`・引用符付きの見出し・引用符付きのキー `'ports':`

形式を列挙する限り穴が残るため、**`yaml`(devDependency, ISC)で解釈**する方針に変えた。
解釈できない記述は通さず失敗させる(fail closed)。

```text
$ node tools/check_compose_ports.mjs        # 実ファイル
OK: 公開ポートはすべて 127.0.0.1 に束縛されています(13 件)

$ npx vitest run tests/unit/check-compose-ports.test.ts
Tests  22 passed (22)   # 7つの書き方 × (違反/適合) + 対象外・壊れた YAML
```
### 追加: マージキー(`<<: *anchor`)

Compose は YAML のマージキーを解決するが、`yaml` の既定(YAML 1.2)では merge は無効である。
解決しないまま検査すると、**継承した ports を読み落として通してしまう**ため、`parse(text, { merge: true })` にした。

```text
x-pg: &pg
  ports: ["5433:5432"]
services:
  postgres:
    <<: *pg
→ 違反として検出(テストで固定)
```

単体テストは **24**。
### 追加: `extends`(別ファイルの継承)

`extends: { file: db.yml, service: postgres }` で継承した ports は、このファイルからは読めない。
黙って「無い」ことにすると検査の穴になるため、**失敗**させる。継承を使いたい場合は、
検査側を対応させる(同じ PR でテストを足す)ことになる。

単体テストは **25**。
### 追加: トップレベルの `include`

`include: [db.yml]` は別ファイルの資源をこのアプリの一部にする。このファイルからは中身を読めないため、
`extends` と同じく**失敗**させる(単体テストで固定)。

単体テストは **26**。検査の方針は次のとおり。

- YAML として解釈する(`yaml` / merge 有効)
- 読めない継承(`extends` / `include`)と解釈できない記述は**通さない**
