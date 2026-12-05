# WP-P1-SEC-035 実行記録 (20261205-1826)

## 対象と環境
- Branch: wp/WP-P1-SEC-035 / base: 10cf764(バッチ5)
- 使い捨て: PostgreSQL 16.6(amd64 エミュレーション)、SeaweedFS 4.52、ClamAV 1.4.3(CI と同じ digest)
- DB: `solvi_wp021_wp020_wp019_wp018_wp015_test` / 合成データのみ
- 日時: 20261205-1826

## 実装

- Migration 0044: `quarantine_key`、`promoted_at` を追加。`quarantine_key` は `quarantine/%` のみ許可。`storage_key` の意味を「配信鍵」に更新。
- アップロード: 検疫鍵と配信鍵を分離し、署名付きPUTは**検疫鍵にだけ**発行。TTL は 300 秒以下、Content-Type と Content-Length を署名対象に含める。応答に鍵を含めない(`storageKey` を型から削除)。
- 鍵生成: `generateStorageKey` を廃止し、`generateQuarantineKey(attachmentId)` / `generateDeliveryKey(attachmentId)` を追加。

## 実行したコマンドと結果

```text
$ npm run db:migrate                    → 44 件を適用
$ node tools/bootstrap_roles.mjs        → exit 0
$ npm run db:seed                       → exit 0
$ npm run check:rls                     → exit 0(OK: RLS設定と接続ロール権限は期待どおり)
$ npm run db:rollback → db:migrate      → reverting 0044 … ok / 1 件を適用
$ npx vitest run tests/unit             → 124 files / 4923 passed / 26 skipped
$ npx vitest run tests/security/collaboration.test.ts tests/security/object-storage.test.ts \
    tests/security/attachment-scan.test.ts tests/security/collaboration-routes.test.ts
                                        → 4 files / 88 tests passed
$ node tools/check_unwired.mjs          → exit 0
$ node tools/check_no_skipped_tests.mjs → exit 0
$ npm run typecheck                     → exit 0
$ npm run check:architecture            → exit 0
$ node tools/check_allowed_paths.mjs    → exit 0(118 WP / 1271 paths)
$ node tools/check_workpackages.mjs     → exit 0
```

## 署名ヘッダーの実地確認(SeaweedFS)

```text
match:           200
length mismatch: 403   ← 署名した Content-Length と違うサイズは拒否
type mismatch:   403   ← 署名した Content-Type と違う種類は拒否
ttl: 300  headers: content-length;content-type;host
```

**これが ADR-0031 の「申告したサイズ・種類でしか PUT できない」の実証**である。S3 でも同じ検証が行われる(署名対象ヘッダーの照合)。

## §7 Acceptance Criteria

| 項目 | 結果 |
|---|---|
| migrate → rollback → migrate | 充足 |
| 検疫鍵と配信鍵が別の値で保存 | 充足(collaboration.test.ts) |
| 応答に鍵を含めない | 充足(型から削除 + テスト) |
| PUT TTL が300秒以下 | 充足(unit + 実地) |
| Content-Type/Length が署名対象 | 充足(unit + 実地 403) |
| 配信鍵への presignPut が無い | 充足(サービス実装 + テスト) |
| 既存行(quarantine_key IS NULL)が従来どおり動く | 充足(既存テスト) |
| attachment-scan / collaboration-routes が通る | 充足 |
| check:rls | 充足 |
| 人間のセキュリティレビュー | **未実施**(レビュー待ち) |

## 逸脱・判断

1. **鍵に organization_id を含めない。** ADR-0031 の鍵形式(`quarantine/<org>/<id>/<nonce>`)から org を落とし、`quarantine/<attachment_id>/<nonce>` と `delivery/<attachment_id>` にした。理由は既存の T-16 方針(キーに組織・チケットの情報を含めない)と矛盾するため。ADR の決定(検疫/配信の分離、書き込み可能鍵の限定)は満たす。**POの確認を要する。**
2. §4 に `tests/security/collaboration.test.ts` と `tests/security/object-storage.test.ts` を追記した(鍵・署名の表明を持つため)。**POの確認を要する。**

## セキュリティ影響

- クライアントが書き込める鍵を検疫領域だけに限定した。配信鍵への署名付きPUTは発行しない。
- 署名対象に Content-Type / Content-Length を含めた。実地で 403 を確認。
- 秘密・鍵は応答にもログにも出さない。

## 未解決事項

- WP-P1-SEC-036(スキャナのハッシュと昇格)と 037(配信条件とバックフィル)は未着手。**037 まで、既存の clean 行は従来どおり配信される**(本WPはアップロード経路のみ)。
- ブラウザ実挙動(実ファイルの PUT)はコード読取で確認した。E2E の実機確認は未実施。
- 人間のセキュリティレビュー。
