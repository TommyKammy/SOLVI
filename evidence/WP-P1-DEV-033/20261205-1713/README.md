# WP-P1-DEV-033 実行記録 (20261205-1713)

## 対象と環境
- Branch: wp/WP-P1-DEV-033 / base: 51d35be(バッチ3)
- 日時: 20261205-1713

## 実行したコマンドと結果

```text
$ node tools/check_allowed_paths.mjs   → exit 0
$ node tools/check_traceability.mjs    → exit 0
$ node tools/check_workpackages.mjs    → exit 0
```

## 成果物

- ADR-0031(proposed): 添付は検疫したbytesだけを配信し、アップロードと配信を別の鍵に分ける
  - Context: 現行実装の事実(600秒の署名付きPUT、checksum 未使用、同一鍵への配信、スキャン後の差し替え可能性)
  - Decision: 検疫鍵と配信鍵の分離 / スキャナによるSHA-256計算と size 照合 / delivery 鍵へのクライアントPUT禁止 / PUTは300秒以内・単回使用 / clean かつ昇格完了のみGET発行 / 既存NULL行のバックフィル(fail closed) / 昇格・失敗の監査
  - Rejected: TTL短縮のみ、クライアント申告checksumのみ、全添付WORM、毎回のAPI検証
- ADR Index に proposed 行を追加(未承認と明記)
- 台帳・依存マップ・RTM・MANIFEST を更新

## 変更ファイル

- docs/planning/07_ADR/ADR-0031_Attachment_Integrity_and_Quarantine.md(新規)
- docs/planning/07_ADR/07.0_ADR_Index.md
- docs/planning/06_WorkPackages/P1_Foundation/WP-P1-DEV-033.md(新規)
- docs/planning/06_WorkPackages/06.0_WorkPackage_Register.md
- docs/planning/06_WorkPackages/06.1_Dependency_Map.md
- docs/planning/03_Requirements/03.18_Requirements_Traceability_Matrix.md
- docs/planning/MANIFEST.md

## Migration

なし。rollback は PR の revert。

## セキュリティ影響

なし(計画文書のみ)。ADR 草案はセキュリティ決定であり、PO + Security Reviewer の承認まで実装しない。

## 未解決事項

- ADR-0031 の承認(または却下)。
- 承認後の実装WP起票(バッチ5): スキーマ/Migration、スキャナのハッシュと昇格、アップロードURL制約、ダウンロード条件、バックフィル、監査イベント。
- 02.14 Threat Model と 02.17 Audit Event Catalog の更新は実装WPで行う。

## 追記: 承認(2026-12-05)

- Product Owner が ADR-0031 を承認した。ADR の status を accepted へ変更し、ADR Index の行を accepted / 2026-12-05 に更新した。
- **既存添付は配信停止(fail closed)でよい**との判断を得た。ADR §Migration Impact の「再計算できない行は failed とし配信しない」をそのまま適用する。
- 実装はバッチ5のWPで行う(ADR の Follow-up)。
