# WP-P1-DEV-034 実行記録 (20261205-1813)

## 対象と環境
- Branch: wp/WP-P1-DEV-034 / base: 583cb69(ADR-0031 承認済み)
- 日時: 20261205-1813

## 実行したコマンドと結果

```text
$ node tools/check_allowed_paths.mjs   → exit 0
$ node tools/check_traceability.mjs    → exit 0
$ node tools/check_workpackages.mjs    → exit 0
```

## 起票したWP(依存順)

1. **WP-P1-SEC-035**(8pt / high / Gate A): 検疫鍵と配信鍵の分離、アップロードURLの制約(TTL 300秒・Content-Type/Length 署名・単回使用)。Migration 0044(quarantine_key, promoted_at)。
2. **WP-P1-SEC-036**(8pt / high / Gate A): スキャナでのストリームSHA-256とサイズ照合、配信鍵への昇格、失敗は failed、監査イベント attachment.promoted / attachment.integrity_failed、02.17 と 02.14 の更新。
3. **WP-P1-SEC-037**(8pt / high / Gate A): 配信条件を clean + promoted_at + checksum に限定、既存添付のバックフィル(再計算不能は failed = 配信停止)、Migration 0045(NOT NULL と CHECK)、Runbook。

**PO 判断の反映**: 既存添付は配信停止でよい(2026-12-05 承認)を WP-P1-SEC-037 の §1・§9 に明記した。

## 変更ファイル

- docs/planning/06_WorkPackages/P1_Foundation/WP-P1-DEV-034.md(新規)
- docs/planning/06_WorkPackages/P1_Foundation/WP-P1-SEC-035.md(新規)
- docs/planning/06_WorkPackages/P1_Foundation/WP-P1-SEC-036.md(新規)
- docs/planning/06_WorkPackages/P1_Foundation/WP-P1-SEC-037.md(新規)
- docs/planning/06_WorkPackages/06.0_WorkPackage_Register.md
- docs/planning/06_WorkPackages/06.1_Dependency_Map.md
- docs/planning/03_Requirements/03.18_Requirements_Traceability_Matrix.md
- docs/planning/MANIFEST.md

## Migration

なし(計画文書のみ)。実装WPがそれぞれ Migration 0044 / 0045 を持つ。

## セキュリティ影響

なし(計画文書のみ)。035〜037 はいずれも人間のセキュリティレビューを要する。

## 未解決事項

- 実装の順序: 035 → 036 → 037。035 は既存のアップロード経路に触れるため、適用時に停止時間の要否を決める(§10)。
- SeaweedFS が署名対象ヘッダー(Content-Length 等)を検証するかは実装時に確認する(確認できない場合は止めて報告)。
