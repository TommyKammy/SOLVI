# WP-P1-CI-064 検証記録 (20261206-1625)

## 目的

`attachment_flow` は ClamAV と worker のスキャン完了待ちが必要で、CI では実行していなかった。
ClamAV を `e2e` ジョブのサービスに追加し、添付の検疫→スキャン→配信を CI の常設ゲートにする。

## 実測

| 項目 | 結果 |
|---|---|
| ClamAV 起動 | 36秒で `Clamd is up` |
| `attachment_flow`(スキャン有効) | **18 OK / 0 NG / exit 0** |
| 従来(スキャン無効) | 12 OK / 3 NG / タイムアウト |

6本の連続実行(新しいDB):

```text
audit_export_flow exit=0 ng=0
group_flow        exit=0 ng=0
relation_flow     exit=0 ng=0
portal_flow       exit=0 ng=0
leaver_flow       exit=0 ng=0
attachment_flow   exit=0 ng=0
```

## 実行したコマンド

```bash
docker run -d --name solvi-cl-av -p 127.0.0.1:3310:3310 \
  clamav/clamav:1.4.3@sha256:75fb5fd95fcbe1d7e6d240c369c1572b686ee2c95949d1042b5148de8eddebb4
docker exec solvi-cl-av clamdcheck.sh
export CLAMAV_HOST=127.0.0.1 CLAMAV_PORT=3310
npx tsx services/worker/src/main.ts &
node tools/e2e/attachment_flow.mjs
for name in audit_export_flow group_flow relation_flow portal_flow leaver_flow attachment_flow; do
  timeout 240 node "tools/e2e/$name.mjs"; echo "$name exit=$?"
done
```

## 変更

- `.github/workflows/ci.yml`: `e2e` ジョブに `clamav` サービス・`CLAMAV_HOST`/`CLAMAV_PORT`・6本目のフロー。
- `docs/planning/06_WorkPackages/P1_Foundation/WP-P1-CI-064.md`(新規)
- `docs/planning/06_WorkPackages/06.0_WorkPackage_Register.md`
- `docs/planning/MANIFEST.md`

## セキュリティ影響

なし(CI 専用の使い捨てスキャナ。Secret の追加なし)。
