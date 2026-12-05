---
project: SOLVI
doc_id: "WP-P1-SEC-037"
title: "配信条件を昇格済みに限定し、既存添付をバックフィルする"
category: "06_WorkPackages"
type: "workpackage"
status: "baseline"
version: "0.1.0"
created: "2026-12-05"
updated: "2026-12-05"
owner: "SOLVI Product Team"
tags: ["workpackage", "p1", "security", "attachment", "migration"]
source_of_truth: true
implementation_status: "review"
story_points: 8
risk: "high"
workstream: "SEC"
phase: "P1"
requirement_ids: ["FR-TKT-005", "NFR-SEC-006"]
depends_on: ["WP-P1-SEC-036"]
aliases: ["WP-P1-SEC-037"]
---

# WP-P1-SEC-037: 配信条件を昇格済みに限定し、既存添付をバックフィルする

| 項目 | 値 |
|---|---|
| Phase | P1 |
| Workstream | SEC |
| Risk | high |
| Story Points | 8 |
| Suggested Owner | Security Reviewer |
| Parallelizable | No(配信条件とデータ移行に触れる) |
| Gate | Gate A |

## 1. Purpose

[[ADR-0031_Attachment_Integrity_and_Quarantine]] の Decision 4 と 5 を実装する。現在のダウンロードは `scan_status = 'clean'` だけを条件にしており、**checksum と昇格の有無を確かめていない**。また既存の clean 行は checksum が NULL で、検査済みbytesであることを示せない。

本WPで、配信条件を「clean かつ昇格済みかつ checksum あり」に限定し、既存添付をバックフィルする。**再計算できない既存添付は配信停止(fail closed)** とする。これは 2026-12-05 に Product Owner が承認した判断である(ADR-0031 Status)。

## 2. Requirement IDs

`FR-TKT-005`, `NFR-SEC-006`

## 3. Dependencies

[[WP-P1-SEC-036]](昇格と checksum の記録。Review)、[[ADR-0031_Attachment_Integrity_and_Quarantine]](accepted)

## 4. Scope / Allowed Paths

- `services/api/src/modules/ticket/collaboration.service.ts`(配信条件)
- `db/migrations/`(0045)
- `tools/backfill_attachment_integrity.ts`(新規。tsx で実行)
- `tests/security/attachment-scan.test.ts`
- `tests/security/attachment-delete.test.ts`
- `tests/security/collaboration-routes.test.ts`
- `docs/planning/08_Runbooks/`(バックフィル手順)
- `tests/unit/attachment-backfill.test.ts`(§4 追記。順序・接続ロールの検査)
- `docs/planning/02_Architecture/02.17_Audit_Event_Catalog.md`(§4 追記。`attachment.backfilled`)
- `tools/check_unwired.mjs`(§4 追記。スキャン結果の書き手を2か所まで許容)
- `docs/planning/06_WorkPackages/P1_Foundation/WP-P1-SEC-037.md`
- `evidence/WP-P1-SEC-037/`

## 5. Out of Scope

- アップロード経路(035)、スキャナ(036)。
- 削除済み添付の復元。
- 既存添付の内容の再検査(バックフィルはハッシュとサイズの記録まで。ClamAV の再実行はしない)。
- ADR-0031 の決定の変更。

## 6. Deliverables

- 配信条件(`createDownloadUrl`):
  - `scan_status = 'clean'` **かつ** `promoted_at IS NOT NULL` **かつ** `checksum_sha256 IS NOT NULL` のときだけ署名付きGETを発行する。
  - 条件を満たさない既存添付は、**409 と「このファイルは安全性を確認できないため取得できません」**を返す(検査中・感染・失敗の既存メッセージと区別する)。
  - 拒否は既存の DenialRecorder 経路で記録する(rule: `attachment_integrity`)。
- `tools/backfill_attachment_integrity.ts`:
  - `--dry-run`(既定)で対象件数と内訳を出す。`--apply` で実行する。
  - 各対象について配信鍵からオブジェクトを取得し、SHA-256 とサイズを計算する。サイズが `size_bytes` と一致し、取得できた場合だけ `checksum_sha256` と `promoted_at` を記録する。
  - 取得できない・サイズ不一致は `scan_status = 'failed'` にする。
  - 冪等(再実行で二重に処理しない)。件数と結果を出力し、監査イベント `attachment.backfilled` を記録する。
- Migration 0045:
  - バックフィル完了後に `checksum_sha256` を **NOT NULL** にする。
  - `CHECK (scan_status <> 'clean' OR (promoted_at IS NOT NULL AND checksum_sha256 IS NOT NULL))` を追加する。
  - down で制約と NOT NULL を戻せること。
- テスト:
  - 既存の clean 行(checksum NULL)はダウンロードできない(409)
  - バックフィル後にダウンロードできる
  - バックフィルで取得できない行は `failed` になり、ダウンロードできない
  - Migration 0045 の up/down が通る
- Runbook に、バックフィルの実行順序(dry-run → apply → Migration 0045)と、配信停止になる件数の確認方法を書く。

## 7. Acceptance Criteria

- [ ] 配信条件が clean + promoted_at + checksum の3条件になっており、テストで固定されている
- [ ] 既存の clean/checksum NULL 行は 409 で配信されない(テストで固定)
- [ ] `node tools/backfill_attachment_integrity.ts --dry-run` が対象件数と内訳を出し、DBを変更しない
- [ ] `--apply` 後、再計算できた行はダウンロードでき、できなかった行は `failed` になる
- [ ] バックフィルは冪等(2回実行しても件数が増えない)
- [ ] Migration 0045 の up/down が成功する
- [ ] `tests/security/attachment-scan.test.ts` / `attachment-delete.test.ts` / `collaboration-routes.test.ts` が通る
- [ ] Runbook に実行順序と配信停止件数の確認方法がある
- [ ] 人間のセキュリティレビューを受けている

## 8. Verification and Evidence

- 実行: `node tools/backfill_attachment_integrity.ts --dry-run` / `--apply`、`npm run test:security -- tests/security/attachment-scan.test.ts tests/security/attachment-delete.test.ts tests/security/collaboration-routes.test.ts`、`npm run db:migrate` / `db:rollback`。
- DB・Object Storage が必要。[[WP-P1-CI-032]] の手順で使い捨て環境を作り、**合成の既存添付(checksum NULL)を用意して**検証する。
- Evidence: `evidence/WP-P1-SEC-037/<YYYYMMDD-HHMM>/README.md`(dry-run/apply の出力、配信停止件数、テスト結果)。

## 9. Security and Audit

- 既存添付の配信を止める**利用者影響のある変更**である。PO は 2026-12-05 に承認済み。適用手順で件数を周知する。
- 配信拒否は監査に残す(rule: `attachment_integrity`)。
- ハッシュ・ファイル名を監査に入れない。
- 人間のセキュリティレビューが必須。

## 10. Rollback / 失敗時の扱い

- コードは revert できる。Migration 0045 の down で制約と NOT NULL を戻せる。
- バックフィルで誤って `failed` にした行は、原因を直して再実行する(`--apply` は冪等)。**元の clean に戻す操作は提供しない**(検査済みでないものを clean に戻さない)。
- 配信停止件数が想定より多い場合は、適用を止めて報告する。

## 11. Codex app Prompt

- 読む正本: 本WP、[[ADR-0031_Attachment_Integrity_and_Quarantine]]、`services/api/src/modules/ticket/collaboration.service.ts` の `createDownloadUrl`、`02.17_Audit_Event_Catalog.md`。
- 手順:
  1. 現行の配信条件を確認する(clean のみ)。
  2. 3条件に限定し、拒否のメッセージと監査を分岐させる。
  3. バックフィルツールを dry-run 既定で作り、冪等にする。
  4. 使い捨て環境で既存行を作って検証し、Migration 0045 を当てる。
  5. Runbook を書く。
- やってはいけないこと:
  - checksum を推測で埋めること。
  - 再計算できない行を clean のままにすること。
  - 配信停止の件数を確認せずに適用すること。

## 12. Definition of Done

- [ ] §7 をすべて満たす
- [ ] §13 に変更ファイル、Migration と rollback、実行コマンドと結果、配信停止件数、セキュリティ影響、未解決事項を記録
- [ ] 人間のセキュリティレビュー

## 13. Execution Log

| Date | Actor | Commit/PR | Result | Evidence | Notes |
|---|---|---|---|---|---|
| 2026-12-05 | lead (DeepSeek Harness) | (未コミット) | Ready | `evidence/WP-P1-SEC-037/` | バッチ5で起票。実装は別ブランチ |

### 2026-12-05 実装(統合PR)

- 配信条件に promoted_at と checksum_sha256 を追加(いずれか欠ける clean 行は 409)。
- Migration 0045: clean の行だけ checksum/promoted_at を必須にする CHECK 制約。
  ※ ADR の「checksum NOT NULL」は pending/failed 行にハッシュが無いため全体には掛けられない。clean に限定した制約にした。
- tools/backfill_attachment_integrity.ts(dry-run 既定・--apply・冪等)。§4 の .mjs から .ts に変更(tsx で実行)。
- Runbook: 08.14_Attachment_Integrity_Backfill。
- 検証: 添付関連5ファイル・105テスト通過。バックフィルの dry-run は実DBで0件を確認(新規DBのため)。

### 2026-12-05 Codex レビュー1回目への対応(WP-P1-SEC-037)

- **バックフィルの原子性(AGENTS.md §1.7)。** 状態の更新と監査の記録を1つの
  トランザクションにした。監査のINSERTが失敗すれば `failed` への遷移も戻る。
  成功側も `attachment.backfilled` を同じトランザクションで記録する(§6 の未実装分)。
  UPDATE は `scan_status = 'clean'` を条件にするため、再実行で監査を二重に書かない。
- **接続の関門。** `DATABASE_ADMIN_URL` を必須にし(アプリロールへの暗黙のフォールバックを
  廃止)、実行前に `pg_roles` で `rolsuper` / `rolbypassrls` を確かめる。
  越えられないロールは**何も書かずに終了コード2**。越えられないまま実行すると
  「対象0件」を成功として報告し、未処理の clean 行が残って 0045 が落ちる。
- **削除と昇格の直列化。** `deleteAttachment` がスキャナと同じ助言ロック
  (`hashtextextended('attachment:' || $1::uuid::text, 0)`)をトランザクション内で取る。
  実体の削除から監査の記録までが1つの区間になり、走査中のスキャナは
  `deleted_at` を見て昇格を取りやめる。
- **監査カタログ。** `attachment.backfilled` を 02.17 に追記(§4 追記)。
- **重複した書き手の整理。** `check:unwired` の「添付のスキャン結果の書き込み」を
  2か所(オンラインのスキャナ/オフラインのバックフィル)まで許容するよう更新(§4 追記)。
  3か所以上に増えれば落ちる。
- 変更ファイル: `tools/backfill_attachment_integrity.ts` /
  `services/api/src/modules/ticket/collaboration.service.ts` /
  `tests/security/attachment-delete.test.ts` / `tests/unit/attachment-backfill.test.ts` /
  `docs/planning/02_Architecture/02.17_Audit_Event_Catalog.md` / `tools/check_unwired.mjs`。
- 検査:
  ```bash
  npx vitest run tests/unit/attachment-backfill.test.ts        # 11 passed
  npx vitest run tests/security/attachment-scan.test.ts tests/security/attachment-delete.test.ts
  ```
- 実DBでの確認(使い捨て compose 相当の環境、Migration 0044 まで適用):
  ```text
  DRY-RUN 対象=3 検証OK=1 サイズ不一致=1 実体なし=1
  APPLY   対象=3 検証OK=1 サイズ不一致=1 実体なし=1
  → 検証OKの行: scan_status=clean / checksum 記録 / promoted_at 記録 / attachment.backfilled
  → サイズ不一致・実体なし: scan_status=failed / attachment.integrity_failed
  再実行: APPLY 対象=0(冪等)
  0045 の制約を再適用: ALTER TABLE(成功)
  DATABASE_ADMIN_URL=アプリロール: 終了コード2(RLS を越えられない)
  ```
- セキュリティ影響: 監査が書けない状態で添付を failed にしない(根拠の無い失敗を作らない)。
  越境できない接続での「静かな0件」を排除。削除した添付の復活経路を塞いだ。
- 未解決事項: なし。
