---
project: SOLVI
doc_id: "WP-P1-CI-067"
title: "公開ポートのループバック束縛をCIで固定し、SEC-14を再判定する"
category: "06_WorkPackages"
type: "workpackage"
status: "baseline"
version: "0.1.0"
created: "2026-12-07"
updated: "2026-12-07"
owner: "SOLVI Product Team"
tags: ["workpackage", "p1", "ci", "security"]
source_of_truth: true
implementation_status: "in-progress"
story_points: 3
risk: "low"
workstream: "CI"
phase: "P1"
requirement_ids: ["NFR-MNT-001"]
depends_on: ["WP-P1-CI-065", "WP-P1-SEC-066"]
aliases: ["WP-P1-CI-067"]
---

# WP-P1-CI-067: 公開ポートのループバック束縛をCIで固定し、SEC-14を再判定する

| 項目 | 値 |
|---|---|
| Phase | P1 |
| Workstream | CI |
| Risk | low |
| Story Points | 3 |
| Suggested Owner | Tech Lead |
| Parallelizable | Yes(静的検査のみ) |
| Gate | Gate 1 |

## 1. Purpose

[[WP-P1-SEC-066]] で公開ポートを `127.0.0.1` に束縛し、[[ADR-0032_Local_Stack_Loopback_Only_Ports]] に方針を定めた。
しかし**方針を守っていることを確かめる者は居ない**。次に `ports:` を1行足す人が `127.0.0.1:` を付け忘れれば、
同じ穴(SEC-14 の不適合)が静かに戻る。

本WPは、**記述された公開ポートの束縛アドレスを CI で検査**し、SEC-14 を「適合」として閉じる。

## 2. Requirement IDs

`NFR-MNT-001`(SEC-14 は外部標準の要求であり RTM の行は無い)

## 3. Dependencies

[[WP-P1-CI-065]](SEC-14 の実測。Done)、[[WP-P1-SEC-066]](束縛の修正。Done)

## 4. Scope / Allowed Paths

- `tools/check_compose_ports.mjs`(新規)
- `tests/unit/check-compose-ports.test.ts`(新規)
- `package.json`(`check:ports` と `check:all` への追加)
- `package-lock.json`(検査用の `yaml` を追加。§6.1)
- `docs/planning/06_WorkPackages/P1_Foundation/WP-P1-CI-067.md`(新規)
- `docs/planning/06_WorkPackages/P1_Foundation/WP-P1-CI-065.md`(判定の再判定のみ)
- `docs/planning/06_WorkPackages/06.0_WorkPackage_Register.md`
- `docs/planning/03_Requirements/03.18_Requirements_Traceability_Matrix.md`
- `docs/planning/MANIFEST.md`
- `evidence/WP-P1-CI-067/`

## 5. Out of Scope

- `docker-compose.yml` の変更(既に束縛済み。本WPは検査を足すだけ)。
- 本番のネットワーク設計。
- 公開ポート以外の compose 検査(イメージ digest は `check:images` が既に担当)。

## 6. Deliverables

1. `tools/check_compose_ports.mjs`: `docker-compose.yml` の `ports:` を読み、**すべてが `127.0.0.1:` で始まる**ことを検査する。
   - `docker compose config` は使わない(必須変数が `.env` 無しでは解決できず、静的検査で動かない)。
   - `expose:` は「公開しない」宣言なので対象外。
2. `tests/unit/check-compose-ports.test.ts`: パーサと判定の単体テスト(実ファイルが適合であることも含む)。
3. `package.json`: `check:ports` を追加し、`check:all` に含める(CI の静的検査で自動的に走る)。
4. `WP-P1-CI-065` の判定を「部分適合(要修正)」→「**適合**」へ再判定する(元の指摘は履歴として残す)。

### 6.1 新規依存の承認事項(AGENTS.md §1.13)

- **追加**: `yaml`(devDependency。CI の静的検査だけで使う)
- **理由**: 公開ポートの記述を検査するには YAML を正しく解釈する必要がある。手書きの部分パーサでは、
  引用符付きのキー・アンカー・複数行の並び・フロー形式などを取りこぼし、「無かったこと」にしてしまう
  (レビューで4種類の取りこぼしが見つかった)。取りこぼしは検査の穴そのものである。
- **代替案**: (a) `docker compose config` — 必須変数が `.env` 無しでは解決できず、環境変数を用意しない
  静的検査で使えない。(b) 手書きパーサの拡張 — 取りこぼしの指摘が繰り返され、YAML の全形式を
  網羅できる保証が無い。いずれも採らない。
- **ライセンス**: ISC。**メンテナンス**: 活発(eemeli/yaml、依存ゼロ)。
- **承認**: 2026-12-07、本WPのレビュー対応として追加(PRのマージをもって承認とする)。

## 7. Acceptance Criteria

- [ ] `npm run check:ports` が現行 `docker-compose.yml` で成功する
- [ ] **束縛を外した入力では失敗する**ことを確認する(検査が実際に効く)
- [ ] 単体テストが追加され、`npm run test:unit` に含まれる
- [ ] `check:all` に組み込まれ、CI の静的検査で走る
- [ ] `WP-P1-CI-065` の判定が「適合」に更新されている

## 8. Verification and Evidence

- `npm run check:ports`(現行ファイル)
- 束縛を1件外した写しに対する実行(落ちることの確認)
- `npm run test:unit -- tests/unit/check-compose-ports.test.ts`
- `npm run check:all`

Evidence: `evidence/WP-P1-CI-067/<YYYYMMDD-HHMM>/`

## 9. Security and Audit

- 検査の追加のみ。公開範囲は変えない(既にループバック)。
- 認可・RLS・監査・Secret の変更は無い。

## 10. Rollback

本PRの revert で戻る。

## 11. References

[[WP-P1-CI-065]] / [[WP-P1-SEC-066]] / [[ADR-0032_Local_Stack_Loopback_Only_Ports]]

## 12. Definition of Done

- [ ] §7 をすべて満たす
- [ ] §8 の Evidence を保存した
- [ ] WP台帳・RTM・MANIFEST を更新した
- [ ] Execution Log へ追記した

## 13. Execution Log

| Date | Actor | Commit/PR | Result | Evidence | Notes |
|---|---|---|---|---|---|
| 2026-12-07 | lead (DeepSeek Harness) | (本ブランチ、未マージ) | In progress | `evidence/WP-P1-CI-067/` | PO 承認「(A) SEC-14 の再判定と回帰防止」で起票 |

### 2026-12-07 実装(検査と再判定)

**完了**:

- `tools/check_compose_ports.mjs` を追加した。`ports:` の記述を読み、`127.0.0.1:` 以外の束縛を検出する。
  `docker compose config` を使わない理由(必須変数が `.env` 無しでは解決できず静的検査で動かない)を冒頭に書いた。
- `tests/unit/check-compose-ports.test.ts` を追加した(9 テスト。実ファイルが適合であることも含む)。
- `check:ports` を追加し、`check:all` に組み込んだ(CI の静的検査で走る)。
- `WP-P1-CI-065` の判定を「**適合**」に再判定した(元の指摘は残した)。

**検証**:

```text
$ npm run check:ports
OK: 公開ポートはすべて 127.0.0.1 に束縛されています(13 件)

$ (束縛を1件外した写しに対して) node tools/check_compose_ports.mjs /tmp/ports-test/bad.yml
NG   postgres:21 0.0.0.0:${POSTGRES_PORT:-5433}:5432 はループバックに束縛されていません(束縛: 0.0.0.0)
1 件の公開ポートが 127.0.0.1 束縛ではありません(ADR-0032)。
exit=1

$ npx vitest run tests/unit/check-compose-ports.test.ts
Tests  9 passed (9)
```


**レビュー対応**: `ports:` の書き方によって検査をすり抜けられる指摘を受けた。

- `ports: # コメント`(キーの末尾コメント)を読めるようにした。
- フロー形式(`ports: ["..."]`)を読めるようにした。
- **解釈できない宣言は通さない**(`ports: 5433:5432` やロング形式 `- target: ...` は「検査できない」として失敗)。
  黙って無視すると検査の穴になるため、fail closed にした。
- 単体テストを 9 → **14** に増やした(上記の形式を含む)。
- **インデントなしの並び**(`ports:` と同じ深さの `- ...`)も読むようにした。先頭要素の深さを覚え、
  それ以外の並びは解釈せず**失敗**させる(黙って「無い」ことにしない)。
- **サービス見出しの末尾コメント**(`postgres: # PostgreSQL`)を読むようにした。解釈できない見出しは
  `(unknown)` として**失敗**させる(所属不明の公開ポートを落とさない)。
- YAML の**マージキー**(`<<: *anchor`)を解決してから検査する(Compose は解決するため、既定のままだと継承した ports を読み落とす)。
- 別ファイルの service を継承する **`extends`** は、このファイルから ports を読めないため**失敗**させる(黙って「無い」ことにしない)。
- トップレベルの **`include`**(別ファイルを取り込む)も、中身を読めないため**失敗**させる。

**セキュリティ影響**: 検査の追加のみ。**未解決**: なし。
