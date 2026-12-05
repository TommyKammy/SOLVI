---
project: SOLVI
doc_id: "WP-P1-SEC-036"
title: "スキャナでハッシュを計算し、検査済みbytesだけを配信鍵へ昇格する"
category: "06_WorkPackages"
type: "workpackage"
status: "baseline"
version: "0.1.0"
created: "2026-12-05"
updated: "2026-12-05"
owner: "SOLVI Product Team"
tags: ["workpackage", "p1", "security", "attachment"]
source_of_truth: true
implementation_status: "review"
story_points: 8
risk: "high"
workstream: "SEC"
phase: "P1"
requirement_ids: ["FR-TKT-005", "AUD-001"]
depends_on: ["WP-P1-SEC-035"]
aliases: ["WP-P1-SEC-036"]
---

# WP-P1-SEC-036: スキャナでハッシュを計算し、検査済みbytesだけを配信鍵へ昇格する

| 項目 | 値 |
|---|---|
| Phase | P1 |
| Workstream | SEC |
| Risk | high |
| Story Points | 8 |
| Suggested Owner | Security Reviewer |
| Parallelizable | No(スキャナと昇格に触れる) |
| Gate | Gate A |

## 1. Purpose

[[ADR-0031_Attachment_Integrity_and_Quarantine]] の Decision 2 と 6 を実装する。現在のスキャナは検疫オブジェクトを検査して `clean` を書くが、**どのbytesを検査したかを記録せず、配信鍵への昇格も行わない**。

本WPで、スキャナがストリームで SHA-256 とサイズを計算し、**検査したbytesを配信鍵へ昇格した後にだけ** `clean` にする。失敗は `failed` とし、配信しない。

**ADR の決定を変えない。** 変更が必要なら後継ADRを提案する。

## 2. Requirement IDs

`FR-TKT-005`, `AUD-001`

## 3. Dependencies

[[WP-P1-SEC-035]](検疫鍵と配信鍵。Review)、[[ADR-0031_Attachment_Integrity_and_Quarantine]](accepted)

## 4. Scope / Allowed Paths

- `services/worker/src/jobs/scan/attachment-scanner.ts`
- `services/worker/src/main.ts`(配線が変わる場合のみ)
- `services/api/src/common/audit/audit.ts`(監査イベント型の追加)
- `docs/planning/02_Architecture/02.17_Audit_Event_Catalog.md`(baseline)
- `docs/planning/02_Architecture/02.14_Threat_Model.md`(draft。T-15/T-16 の記述更新)
- `tests/security/attachment-scan.test.ts`
- `tests/unit/clamav.test.ts`(スキャナ単体の既存テスト)
- `packages/shared/src/observability/metrics.ts`(§4 追記。スキャン結果 failed)
- `tests/support/scan.ts`(§4 追記。clean の前提を昇格済みに統一)
- `docs/planning/06_WorkPackages/P1_Foundation/WP-P1-SEC-036.md`
- `evidence/WP-P1-SEC-036/`

## 5. Out of Scope

- アップロード経路(035)。
- 配信条件と既存添付のバックフィル(037)。
- スキャナ製品(ClamAV)の変更。
- ADR-0031 の決定の変更。

## 6. Deliverables

- スキャナ:
  - 検疫オブジェクトを**ストリームで読みながら** SHA-256 を計算し、実サイズを `size_bytes` と照合する。
  - ClamAV の判定が clean かつサイズ一致・ハッシュ取得に成功した場合だけ、**配信鍵へコピー(または取得して書き込み)**する。コピー元と配信鍵のハッシュが一致することを確かめる。
  - 成功時: `checksum_sha256` と `promoted_at` を書き、`scan_status = 'clean'` にする。**同一トランザクション**で行う。
  - 失敗時: `scan_status = 'failed'`。配信鍵は作らない(部分コピーが残った場合は削除する)。
  - 昇格後に検疫オブジェクトを削除する。削除に失敗しても `clean` は維持し、孤児として棚卸しの対象にする。
  - 同じ添付に対して再実行しても二重に昇格しない(冪等)。
- 監査イベント: `attachment.promoted`(成功)、`attachment.integrity_failed`(失敗)。`02.17_Audit_Event_Catalog.md` に型・必須項目・redact 方針を追記する。**ファイル名・ハッシュ値そのものは入れない**(参照IDとサイズ・結果のみ)。
- 02.14 Threat Model の T-15/T-16 を、本ADRの構成で閉じた旨に更新する。
- テスト:
  - ハッシュ不一致 → `failed`、配信鍵なし
  - サイズ不一致 → `failed`
  - ClamAV が infected → 従来どおり `infected`、昇格なし
  - 成功 → `checksum_sha256` と `promoted_at` が入り、`clean`、監査イベントが1件
  - 再実行 → 昇格が重複しない

## 7. Acceptance Criteria

- [ ] `tests/unit/clamav.test.ts` に、ハッシュ・サイズ不一致・成功・再実行のケースが追加され、通る
- [ ] `tests/security/attachment-scan.test.ts` が、DB + ClamAV + SeaweedFS 環境で通る
- [ ] 成功した添付だけが配信鍵を持ち、`checksum_sha256` と `promoted_at` が入る(テストで固定)
- [ ] 失敗した添付は配信鍵を持たず、`failed` になる(テストで固定)
- [ ] 昇格後に検疫オブジェクトが削除される(テストで固定。削除失敗時は `clean` を維持)
- [ ] `attachment.promoted` / `attachment.integrity_failed` が 02.17 に追記され、監査イベントにファイル名・ハッシュ値が入っていない
- [ ] `npm run check:unwired` が通る(新しい監査イベント型が記録されていること)
- [ ] `npm run typecheck` / `npm run check:architecture` が通る
- [ ] 人間のセキュリティレビューを受けている

## 8. Verification and Evidence

- 実行: `npm run test:security -- tests/security/attachment-scan.test.ts`、`npx vitest run tests/unit/clamav.test.ts`、`npm run check:unwired`、`npm run typecheck`、`npm run check:architecture`。
- DB・ClamAV・Object Storage が必要。[[WP-P1-CI-032]] の手順で使い捨て環境を作る。
- Evidence: `evidence/WP-P1-SEC-036/<YYYYMMDD-HHMM>/README.md`。

## 9. Security and Audit

- 検査済みbytesと配信bytesの一致を、**構成で**保証する変更である。
- 監査には結果と参照IDのみを残す。ファイル名・ハッシュ・内容を入れない(02.17 §4)。
- スキャナが Object Storage へ書き込む権限を持つ。権限を最小化し、配信バケット以外へ書けないことを確認する。
- 人間のセキュリティレビューが必須。

## 10. Rollback / 失敗時の扱い

- コードは revert できる。既に昇格した行は `clean` のままでよく、配信鍵はそのまま使える(データ移行は不要)。
- 昇格の途中で失敗した行は `failed` のまま残る。再スキャンの運用(手動再試行)を Runbook に追記する。
- ADR の前提(例: ストレージのコピーが同一リージョン内で原子的)が崩れた場合は止めて報告する。

## 11. Codex app Prompt

- 読む正本: 本WP、[[ADR-0031_Attachment_Integrity_and_Quarantine]]、`services/worker/src/jobs/scan/attachment-scanner.ts`、`02.17_Audit_Event_Catalog.md`、`02.14_Threat_Model.md`。
- 手順:
  1. 現行のスキャナの流れ(取得 → ClamAV → clean 更新)を確認する。
  2. ストリームでハッシュとサイズを計算し、昇格と `clean` を同一トランザクションにする。
  3. 失敗時の扱いと冪等性を実装する。
  4. 監査イベントとカタログを追加する。
  5. 使い捨て環境で検証する。
- やってはいけないこと:
  - ハッシュ計算をスキップして clean にすること。
  - ファイル名やハッシュ値を監査に入れること。
  - 失敗した添付の配信鍵を作ること。

## 12. Definition of Done

- [ ] §7 をすべて満たす
- [ ] §13 に変更ファイル、実行コマンドと結果、セキュリティ影響、未解決事項を記録
- [ ] 人間のセキュリティレビュー

## 13. Execution Log

| Date | Actor | Commit/PR | Result | Evidence | Notes |
|---|---|---|---|---|---|
| 2026-12-05 | lead (DeepSeek Harness) | (未コミット) | Ready | `evidence/WP-P1-SEC-036/` | バッチ5で起票。実装は別ブランチ |

### 2026-12-05 実装(統合PR)

- スキャナは検疫鍵を読み、SHA-256 とサイズを確認してから配信鍵へ昇格する。
- clean は昇格後にだけ書く(checksum_sha256 / promoted_at)。
- サイズ不一致は failed(配信しない)。監査 attachment.promoted / attachment.integrity_failed を記録。
- 02.17 監査カタログと 02.14 脅威モデルの該当箇所を更新。
- §4 追記: packages/shared/src/observability/metrics.ts(スキャン結果 failed)、tests/support/scan.ts(clean の前提を昇格済みに統一)。
- 検証: 添付関連5ファイル・105テスト通過。DB制約(clean には checksum と promoted_at が必要)も追加テストで固定。

### 2026-12-05 Codex レビュー1回目への対応(WP-P1-SEC-036)

- **同じ添付を同時に処理しない。** 昇格は「配信鍵へ書く」と「DBを clean にする」に跨る。
  二者が交差すると配信鍵のbytesと `checksum_sha256` が食い違うため、
  添付1件ごとの助言ロック(`pg_try_advisory_lock`)を掴んだ者だけが処理を進め、
  掴めなかった者は**待たずに**次へ回す(`ScanSummary.skipped`)。
  行ロック(`FOR UPDATE`)は SELECT 限定の RLS 例外の内側では取れないため使わない。
  ロックは接続に属するので、周回のあいだ同じ接続を保持する。
- **ロックの内側で状態を取り直す。** claim から実体を読むまでの間に削除・昇格が
  起きていれば、実体を読まず、書かず、結果も書かない。
- **周回で借りる接続は1本だけ。** 助言ロックは接続に属するため、書き込みのために
  2本目を借りると「ロックを持つ接続」と「借り直す接続」を同時に握ることになる。
  ワーカーは30秒ごとに周回を重ね(`services/worker/src/main.ts`、プール上限5)ため、
  5周回が重なると互いの接続を待って**解放に到達できず永久に止まる**。
  候補の取得・ロック・状態の書き込みを同じ接続で行い、この循環を作らない
  (`withOrg` は呼び出し側の接続を受け取る)。
- **中止した昇格は実体を取り消す。** clean への条件付き UPDATE が0行になったら
  (行が消えた)、書いた配信鍵を削除する。残すと「削除したはずの内容」が読める。
- 削除側(`deleteAttachment`)は同じ鍵を取る。変更は 037 の §4 対象のため、
  記録は WP-P1-SEC-037 の §13 に置いた。**鍵の式は両者で一致していなければならない。**
- 変更ファイル: `services/worker/src/jobs/scan/attachment-scanner.ts` /
  `tests/security/attachment-scan.test.ts`(`tests/security/attachment-delete.test.ts` は 037)。
- 検査: 「他のセッションがロックを保持している間は触らない」「昇格の途中で削除されたら
  clean にせず、書いた実体も残さない」「**プールが1本でもスキャンが止まらない**」を追加。
  最後の1件は `max: 1` のプールでスキャンを流す — 接続を借り直す実装ならそこで止まる。
- セキュリティ影響: 同時実行による**配信bytesと記録ハッシュの不一致**と、
  **削除した添付の復活**を塞いだ。`deleted_at` を条件に加えたため、
  削除済みの行に結果を書き戻さない。
- 未解決事項: なし。
