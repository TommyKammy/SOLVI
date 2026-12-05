# 添付整合(035+036+037)実行記録 (20261205-2120)

## 対象と環境
- Branch: codex/attachment-integrity-20261205 / base: c54ed5c(PR #33 マージ後 main)
- 使い捨て: PostgreSQL 16.6(amd64 エミュレーション)、SeaweedFS 4.52、ClamAV 1.4.3(CI と同じ digest)
- DB: solvi_wp021_wp020_wp019_wp018_wp015_test / 合成データのみ

## 実装

- Migration 0044: quarantine_key / promoted_at と形式CHECK。
- Migration 0045: clean の行だけ checksum/promoted_at を必須にする CHECK。
- アップロード: 検疫鍵へ。署名付きPUTは300秒以下・Content-Type/Length署名。応答に鍵を含めない。
- スキャナ: 検疫鍵を読み、SHA-256 とサイズを確認してから配信鍵へ昇格。clean は昇格後にだけ書く。
- 失敗: サイズ不一致・実体不一致は failed(配信しない)。
- 監査: attachment.promoted / attachment.integrity_failed(actor=system。ファイル名・ハッシュは入れない)。
- 配信: clean かつ promoted_at と checksum_sha256 がある行だけ URL を発行(それ以外は409)。
- 削除: 検疫鍵と配信鍵の両方を消す。
- バックフィル: tools/backfill_attachment_integrity.ts(dry-run 既定・--apply・冪等)。

## 実行したコマンドと結果

- npm run db:migrate → 45 件を適用
- npm run check:rls → exit 0
- npx vitest run <添付関連5ファイル> → 5 files / 105 tests passed
- npx tsx tools/backfill_attachment_integrity.ts → DRY-RUN 対象=0(新規DBのため)
- npm run typecheck → exit 0
- npx vitest run tests/unit → 126 files / 4957 passed / 26 skipped

## §7 の充足

- 検疫鍵と配信鍵の分離、PUTのTTL・署名対象、応答に鍵を含めない: 充足(collaboration.test.ts)。
- スキャナのハッシュ・サイズ・昇格・冪等: 充足(attachment-scan.test.ts の昇格テスト)。
- サイズ不一致は failed で配信鍵を作らない: 充足。
- 配信条件(clean + promoted + checksum): 充足(既存のダウンロードテストが markScanned 経由で昇格済みを前提に通過)。
- DB制約: 充足(clean を checksum なしで作れないことをテストで固定)。
- バックフィル CLI: dry-run を実DBで確認。--apply の実データ検証は本番移行手順(08.14)で行う。
- 人間のセキュリティレビュー: **未実施**(レビュー待ち)。

## 逸脱・判断

1. ADR-0031 の「checksum NOT NULL」は、pending/failed 行にハッシュが無いため全体には掛けられない。**clean の行だけ**を対象にした CHECK 制約にした(主旨は同じ)。
2. 鍵に organization_id を含めない(PR #33 で承認済みの判断を維持)。
3. バックフィルは .mjs ではなく .ts(tsx 実行)。tools/dev_scan_attachments.ts と同じ流儀。

## セキュリティ影響

- 配信されるbytes = 検査されたbytes を構成で保証する。
- クライアントが書き込める鍵は検疫領域だけ。実地でサイズ・種類の不一致が 403 になることを確認済み(PR #33 で検証)。
- 監査にファイル名・ハッシュを入れない。

## 未解決事項

- 人間のセキュリティレビュー。
- 本番データでのバックフィル実行(08.14 の手順)。
