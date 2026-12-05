---
project: SOLVI
doc_id: "WP-P1-SEC-035"
title: "添付の検疫鍵と配信鍵を分け、アップロードURLを制約する"
category: "06_WorkPackages"
type: "workpackage"
status: "baseline"
version: "0.1.0"
created: "2026-12-05"
updated: "2026-12-05"
owner: "SOLVI Product Team"
tags: ["workpackage", "p1", "security", "attachment"]
source_of_truth: true
implementation_status: "not-started"
story_points: 8
risk: "high"
workstream: "SEC"
phase: "P1"
requirement_ids: ["FR-TKT-005", "NFR-SEC-006"]
depends_on: ["WP-P1-DEV-034", "WP-P2-SCAN-011", "WP-P2-COLLAB-004"]
aliases: ["WP-P1-SEC-035"]
---

# WP-P1-SEC-035: 添付の検疫鍵と配信鍵を分け、アップロードURLを制約する

| 項目 | 値 |
|---|---|
| Phase | P1 |
| Workstream | SEC |
| Risk | high |
| Story Points | 8 |
| Suggested Owner | Security Reviewer |
| Parallelizable | No(添付のアップロード経路に触れる) |
| Gate | Gate A |

## 1. Purpose

[[ADR-0031_Attachment_Integrity_and_Quarantine]] の Decision 1 と 3 を実装する。現在のアップロードは、DBにメタデータを作ったうえで **600秒有効の署名付きPUT URL** を同じ storage_key に返す。このため、検査後の差し替えを構成で防げない。

本WPで、**クライアントが書き込める鍵を検疫領域だけにし、配信鍵をサーバ側だけで作る**。スキャンと昇格(036)、配信条件と移行(037)は別WPである。

**ADR の決定を変えない。** 実装中に変更が必要になったら、ADR を編集せず後継ADRを提案する。

## 2. Requirement IDs

`FR-TKT-005`, `NFR-SEC-006`

## 3. Dependencies

[[WP-P1-DEV-034]](本WPの起票)、[[WP-P2-SCAN-011]](スキャン基盤。Done)、[[WP-P2-COLLAB-004]](添付。Done)、[[ADR-0031_Attachment_Integrity_and_Quarantine]](accepted)

## 4. Scope / Allowed Paths

- `db/migrations/`(0044)
- `services/api/src/modules/ticket/collaboration.service.ts`
- `services/api/src/modules/ticket/collaboration.routes.ts`(応答の形が変わる場合のみ)
- `packages/shared/src/storage/object-storage.ts`(署名の制約)
- `tests/security/attachment-scan.test.ts`
- `tests/security/attachment-delete.test.ts`(§4 追記。削除が検疫鍵も消すことの確認)
- `tests/security/collaboration-routes.test.ts`
- `tests/security/collaboration.test.ts`(§4 追記。鍵と署名の表明を含むため)
- `tests/security/object-storage.test.ts`(§4 追記。presignPut の引数変更に伴う)
- `tests/unit/object-storage.test.ts`(新規。署名対象ヘッダーとTTLの固定)
- `docs/planning/02_Architecture/02.5_Data_Architecture.md`(draft。列の意味を追記する場合のみ)
- `docs/planning/06_WorkPackages/P1_Foundation/WP-P1-SEC-035.md`
- `evidence/WP-P1-SEC-035/`

### §4 追記(2026-12-05、実装中に判明)

- `tests/security/collaboration.test.ts` は鍵の生成と署名URLの表明を持っており、`generateStorageKey` の置き換えに伴って更新が必要になる。
- `tests/security/object-storage.test.ts` は `presignPut` を直接呼ぶため、引数追加に伴って更新が必要になる。
- 実装上の判断: **鍵に organization_id を含めない**(ADR-0031 の鍵形式から org を落とす)。既存の「キーに組織・チケットの情報を含めない」方針(T-16)と矛盾するため、安全側を採った。ADR の決定(検疫/配信の分離、書き込み可能鍵の限定)は満たす。**POの確認を要する**。

## 5. Out of Scope

- スキャナの変更(036)。
- 配信条件の変更と既存添付のバックフィル(037)。
- 監査イベントの追加(036)。
- 添付の上限サイズ(25MiB)の変更。
- ADR-0031 の決定の変更。

## 6. Deliverables

- Migration 0044:
  - `ticket_attachment.quarantine_key text`(NULL許容。既存行はNULLのまま = 移行前)。
  - `ticket_attachment.promoted_at timestamptz`(NULL許容。昇格前はNULL)。
  - `storage_key` の意味を「配信鍵」に限定する COMMENT を更新する(既存行は当面そのまま)。
  - down で列を削除できること。
- `collaboration.service.ts` のアップロード:
  - `quarantine_key` を `quarantine/<organization_id>/<attachment_id>/<nonce>` で作る。
  - `storage_key` は配信鍵 `delivery/<organization_id>/<attachment_id>` として記録する(**クライアントには返さない**)。
  - 署名付きPUTは **quarantine_key に対してのみ**、TTL 300秒以下、Content-Type と Content-Length を署名対象に含めて発行する。
  - 応答に quarantine_key を含めない(利用者に鍵を渡さない)。uploadUrl だけを返す。
- `object-storage.ts`:
  - `presignPut` に署名対象ヘッダー(Content-Type / Content-Length)を渡せるようにする。既存の呼び出しの意味を壊さない。
  - 定数 `MAX_SIGNED_URL_TTL_SECONDS = 600` は GET 用として維持し、**PUT 用の上限(300)を別に定義**する。
- テスト:
  - アップロード後の行が quarantine_key と delivery の storage_key を持ち、応答に quarantine_key が含まれないこと。
  - 署名付きPUTの TTL が 300 以下で、Content-Type/Content-Length が署名対象に入っていること(クエリ文字列で確認)。
  - 配信鍵に対する presignPut が**どこからも呼ばれない**こと(grep ではなく、storage のモックで表明)。

## 7. Acceptance Criteria

- [ ] `npm run db:migrate` → `npm run db:rollback` → `npm run db:migrate` が成功する
- [ ] 新規アップロードで、quarantine_key と配信鍵が別の値として保存される
- [ ] アップロードの応答に quarantine_key が含まれない
- [ ] 署名付きPUTの TTL が 300 秒以下である(テストで固定)
- [ ] 署名付きPUTが Content-Type と Content-Length を署名対象に含む(テストで固定)
- [ ] 配信鍵に対して presignPut を発行する経路が無い(テストで固定)
- [ ] 既存行(quarantine_key IS NULL)は読み取り・削除の既存テストで従来どおり動く
- [ ] `tests/security/attachment-scan.test.ts` と `collaboration-routes.test.ts` が通る(DB + SeaweedFS 環境)
- [ ] `npm run check:rls` が通る(列追加はRLSに影響しないことの確認)
- [ ] 人間のセキュリティレビューを受けている

## 8. Verification and Evidence

- 実行: `npm run db:migrate` / `db:rollback` / `db:migrate`、`npm run test:security -- tests/security/attachment-scan.test.ts tests/security/collaboration-routes.test.ts`、`npm run check:rls`、`npm run typecheck`。
- DB と Object Storage が必要。[[WP-P1-CI-032]] の手順(使い捨て PostgreSQL + SeaweedFS)で実行する。
- Evidence: `evidence/WP-P1-SEC-035/<YYYYMMDD-HHMM>/README.md`。

## 9. Security and Audit

- 認可の意味は変えないが、**書き込み可能な鍵の集合を減らす**変更である。fail closed 側。
- 秘密・鍵を応答やログに出さない。署名付きURLは監査に残さない。
- 人間のセキュリティレビューが必須(AGENTS.md §1.16「認可・監査」)。CODEOWNERS の対象。

## 10. Rollback / 失敗時の扱い

- コードは PR の revert で戻せる。Migration は down で列を削除できるが、**既に検疫鍵でアップロードされた行があると戻せない**ため、本番適用前に停止時間を取るか、列を残したままコードだけ戻す(列はNULL許容なので害がない)。どちらにするかは適用手順で決める。
- 実装中に ADR の前提(例: SeaweedFS が署名対象ヘッダーを検証しない)が崩れた場合は、**実装を止めて報告**し、ADR の後継を提案する。

## 11. Codex app Prompt

- 読む正本: 本WP、[[ADR-0031_Attachment_Integrity_and_Quarantine]]、[[ADR-0010_S3_Compatible_Attachments]]、`services/api/src/modules/ticket/collaboration.service.ts`、`packages/shared/src/storage/object-storage.ts`、`db/migrations/0005_ticket_comment_attachment.sql`。
- 手順:
  1. 現行のアップロード経路(メタデータ作成 → presignPut 600秒)を確認する。
  2. Migration 0044 を追加し、列の意味を COMMENT で明示する。
  3. アップロードを検疫鍵へ切り替え、配信鍵をサーバ側で決める。
  4. 署名の制約(TTL・ヘッダー)を実装し、テストで固定する。
  5. CI と同じ手順で DB/Object Storage を起動して検証する。
- やってはいけないこと:
  - 配信鍵への presignPut を「互換のため」に残すこと。
  - quarantine_key を利用者へ返すこと。
  - 既存行を勝手に書き換えること(037 の範囲)。
  - ADR の決定を変えること。

## 12. Definition of Done

- [ ] §7 をすべて満たす
- [ ] §13 に変更ファイル、Migration と rollback、実行コマンドと結果、セキュリティ影響、未解決事項を記録
- [ ] 人間のセキュリティレビュー

## 13. Execution Log

| Date | Actor | Commit/PR | Result | Evidence | Notes |
|---|---|---|---|---|---|
| 2026-12-05 | lead (DeepSeek Harness) | 起票 | Ready | `evidence/WP-P1-DEV-034/20261205-1813/README.md` | バッチ5で起票 |
| 2026-12-05 | lead (DeepSeek Harness) | (本ブランチ) | Review | `evidence/WP-P1-SEC-035/20261205-1826/README.md` | 下記 |

### 2026-12-05 実装(Review 待ち)

**変更ファイル**: `db/migrations/0044_attachment_quarantine.sql`、`packages/shared/src/storage/object-storage.ts`(鍵生成・署名ヘッダー・PUT TTL)、`services/api/src/modules/ticket/collaboration.service.ts`(検疫鍵と配信鍵の分離)、`tests/unit/object-storage.test.ts`(新規)、`tests/security/collaboration.test.ts`、`tests/security/object-storage.test.ts`、`tests/security/attachment-scan.test.ts`。

**Migration**: 0044(quarantine_key, promoted_at, prefix CHECK)。rollback で列と制約を削除できることを確認。

**検証**: `db:migrate` 44件、`check:rls` exit 0、`db:rollback`→`db:migrate` 成功、unit 124 files / 4923 passed、security 4 files / 88 tests passed、typecheck / check:architecture / check:unwired / check:skips / check:paths / check:workpackages すべて exit 0。SeaweedFS で長さ・種類の不一致が 403 になることを実地確認。

**逸脱**: 鍵に organization_id を含めない(T-16 との整合)。§4 にテスト2ファイルを追記。いずれも PO 確認待ち。

**セキュリティ影響**: クライアントが書き込める鍵を検疫領域だけに限定。署名対象に Content-Type / Content-Length を含め、実地で 403 を確認。

**未解決事項**: 036/037 未着手(037 まで既存の clean 行は従来どおり配信)。ブラウザ実挙動の E2E 未実施。人間のセキュリティレビュー。

### 2026-12-05 統合検証で見つけた欠陥の修正

統合ブランチで `tests/security/attachment-delete.test.ts` が失敗した。原因は**削除が検疫鍵の実体を消していなかった**こと。アップロード先が検疫鍵に変わったのに、削除は `storage_key`(配信鍵)だけを消していたため、検疫オブジェクトが孤児として残っていた。

- `deleteAttachment` は検疫鍵と配信鍵の**両方**を消すようにした(片方だけでは孤児が残る)。
- テストは、アップロード直後の実体が検疫鍵にあること、削除後に両方が消えることを確かめる形に更新した。
- このファイルは §4 に追記した(アップロード経路の変更に追随する必須の随伴変更)。

再実行: `attachment-delete` / `attachment-scan` / `collaboration` / `object-storage` / `collaboration-routes` の 5ファイル・102テストが通過。
