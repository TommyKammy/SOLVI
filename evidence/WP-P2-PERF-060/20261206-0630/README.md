# WP-P2-PERF-060 検証記録 (20261206-0630)

## 目的

DEC-009 で期限付き skip にした性能テスト26件のうち、**基準ソースが失われたことによる18件**を置き換える。
比較の基準を現行コミットのバイト列へ取り直し、`git show` に依存しない読み方にする。

## 前提の確認(2026-12-06)

失われた6版の復元可否を git object DB で確認した。

| 基準 | ref | 復元 |
|---|---|---|
| WP-P2-PERF-044 | `08a0904…` | 不可(commit object 無し) |
| WP-P2-PERF-045 | `035288f…` | 不可 |
| WP-P2-PERF-046 | `d66537c…` | 不可 |
| WP-P2-PERF-047 | `15016d7…` | 不可 |
| WP-P2-PERF-048 | `1d5e0ec…` / `1e491c9…` | 不可 |
| WP-P2-PERF-049 | `a49ecbd…` | **可**(公開 blob `f437762…` と同一。既存 fixture) |

全 blob 5,322件の sha256 を走査し、一致したのは WP049 の1版のみだった。

## 変更

- `tests/fixtures/performance/current-ticket-query.ts.source`(20,766 bytes / sha256 `c8493ea3…`)
- `tests/fixtures/performance/current-user-admin.service.ts.source`(47,823 bytes / sha256 `eafa1eeb…`)
- `tools/performance/runtime.mjs`: `fixturePath` の追加、`readBaselineFixture()`、`git show` 7か所の置換
- `tests/unit/performance-runtime.test.ts`: skip 18件の解除と期待値の更新

## 実行した検証

```text
npx vitest run tests/unit/performance-runtime.test.ts  → 195 passed (195)(skip 0)
npx vitest run tests/unit                              → 128 files / 5013 passed / 8 skipped
npm run check:skips                                    → 残る skip は performance-search-static-cli の8件のみ
npm run typecheck / npm run lint / npm run format:check → 成功
npm run check:all                                      → 成功(paths / architecture / images / skips / unwired / traceability / workpackages)
```

## 未解決

- `performance-search-static-cli` の skip 8件(WP053 の承認入力が失われている)。
- `SEARCH_STATIC_BASIS.approved` は false のまま(WP-P1-SEC-028 の fail closed を維持)。
