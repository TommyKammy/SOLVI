# WP-P1-DEV-061 検証記録 (20261206-0910)

## 目的

CI が本番ビルド(`npm run build`)を検証していないため、ビルドの破損が green のまま残る。
本WPは CI に `build` ジョブを足し、**NODE_ENV の落とし穴**を固定する。

## 判明したこと(実測)

[[WP-P1-CI-061]] の検証中に「`next build` が失敗する」ように見えたが、原因は**環境変数**だった。

| NODE_ENV | `npm run build` | 備考 |
|---|---|---|
| 未設定(既定) | **成功** | 全 workspace、`/404` `/500` の prerender も通る |
| `development` | **失敗** | `<Html> should not be imported outside of pages/_document` で `/404` が落ちる |

つまり製品の欠陥ではなく、**本番ビルドを検証する経路が無い**という未配線である。

## 実行した検証

```text
$ unset NODE_ENV; npm run build
  ✓ Compiled successfully
  ƒ Middleware 33.6 kB
  ƒ (Dynamic) server-rendered on demand
  exit=0

$ NODE_ENV=development npm run build
  Error: <Html> should not be imported outside of pages/_document.
  Export encountered an error on /_error: /404, exiting the build.
  exit=1
```

ガードの確認:

```text
$ NODE_ENV=development bash -c 'if [ "${NODE_ENV:-}" = "development" ]; then echo "::error::rejected"; exit 1; fi'
::error::rejected   (exit 1)

$ bash -c '...'   (NODE_ENV 未設定)
build would run     (exit 0)
```

出力の確認: `apps/web/.next/BUILD_ID`(21 bytes)が生成される。

## 変更

- `.github/workflows/ci.yml`: `build` ジョブ(本番ビルド + `NODE_ENV=development` の拒否 + `BUILD_ID` の存在確認)
- `docs/planning/06_WorkPackages/P1_Foundation/WP-P1-DEV-061.md`(新規)
- `docs/planning/06_WorkPackages/06.0_WorkPackage_Register.md`
- `docs/planning/MANIFEST.md`

## セキュリティ影響

なし(CI とビルドのみ。認可・RLS・監査・Secret の変更は無い)。

## 未解決

なし。E2E の配線は [[WP-P1-CI-061]] から続く別WPの範囲。
