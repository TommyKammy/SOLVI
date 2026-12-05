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
## 第2段: WP053 CLI の skip 8件の復帰 (2026-12-06)

### 方針

失われた承認入力(`evidence/WP-P2-PERF-053/20261006-approval/`)は復元できなかった
(backup ref・origin/main・object DB の全 blob を走査済み)。そこで、

1. 承認検証を `assertStaticInputs({ rootDir, approval })` としてパラメータ化し、
   **検証ロジックそのもの**を検査できるようにした(既定は production の旧承認)。
2. `executeSearchStatic` に `dependencies.assertInputs` / `dependencies.corpusSha256` を追加し、
   CLI のロジックを承認の内容から切り離して検査できるようにした。
3. 8件は合成の承認で解除し、失われた承認に依存していた `vi.mock('node:fs')` は
   承認検証の実検査7件へ置き換えた。

### 検証

```text
npx vitest run tests/unit/performance-search-static-cli.test.ts → 16 passed
npx vitest run tests/unit                                       → 128 files / 5025 passed / 0 skipped
npm run check:skips                                             → skip 0件(DEC-009 の26件すべて解消)
npm run typecheck / npm run lint / npm run format:check          → 成功
npm run check:all                                               → 成功
```

### 残り

- WP053 の **production 承認入力**の再作成(現行コミット基準の corpus・12 sources・evidence 在庫)。
- 新しい承認での静的実行1回(実測)と PO 承認。
- 完了後に `SEARCH_STATIC_BASIS.approved` を true にする。
