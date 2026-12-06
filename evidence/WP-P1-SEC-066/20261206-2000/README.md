# WP-P1-SEC-066 検証記録 (20261206-2000)

## 目的

SEC-14 の実測([[WP-P1-CI-065]])で見つかった「管理口が `0.0.0.0` で公開」を解消する。
公開範囲を狭めるだけで、アプリケーションの待受ポート(コンテナ内)は変えない。

## before / after(`docker compose config --format json`)

| サービス | before | after |
|---|---|---|
| postgres | `0.0.0.0:5433` | `127.0.0.1:5433` |
| api | `0.0.0.0:3001`, `0.0.0.0:9464` | `127.0.0.1:3001`, `127.0.0.1:9464` |
| worker | `0.0.0.0:3002` | `127.0.0.1:3002` |
| web | `0.0.0.0:3000` | `127.0.0.1:3000` |
| ai-advisor | `0.0.0.0:3004` | `127.0.0.1:3004` |
| prometheus | `0.0.0.0:9090` | `127.0.0.1:9090` |
| alertmanager | `0.0.0.0:9093` | `127.0.0.1:9093` |
| jaeger | `0.0.0.0:16686`, `0.0.0.0:4318` | `127.0.0.1:16686`, `127.0.0.1:4318` |
| alert-sink | `0.0.0.0:9466` | `127.0.0.1:9466` |
| seaweedfs / clamav | `127.0.0.1`(既存) | 変更なし |

## 実行結果

```text
$ npx --yes node -e "...(compose config の ports を列挙)..."
ai-advisor 127.0.0.1:3004->3004
alert-sink 127.0.0.1:9466->9466
alertmanager 127.0.0.1:9093->9093
api 127.0.0.1:3001->3001
api 127.0.0.1:9464->9464
clamav 127.0.0.1:3310->3310
jaeger 127.0.0.1:16686->16686
jaeger 127.0.0.1:4318->4318
postgres 127.0.0.1:5433->5432
prometheus 127.0.0.1:9090->9090
seaweedfs 127.0.0.1:9100->8333
web 127.0.0.1:3000->3000
worker 127.0.0.1:3002->3002
non-loopback bindings: 0
```

機能の確認(ループバックでも従来どおり使える):

```text
$ docker compose up -d postgres && docker exec solvi-postgres-1 pg_isready ...
$ docker run --network host postgres:16.6-alpine psql -h 127.0.0.1 -p 5433 -U solvi_owner -d solvi -tAc "select 1"
1
```

Prometheus の `--web.enable-lifecycle` は削除した。リポジトリ内に `/-/reload` を使う箇所は無い
(`git grep` で確認)。

## 変更ファイル

- `docker-compose.yml`(13 件の束縛 + 方針コメント + lifecycle 削除)
- `docs/planning/06_WorkPackages/P1_Foundation/WP-P1-SEC-066.md`(新規)
- 台帳・RTM・MANIFEST

## セキュリティ影響

公開範囲を狭める変更(0.0.0.0 → 127.0.0.1)。ネットワーク設定の変更のため、AGENTS §1.16 により人間のレビューが必要。
認可・RLS・監査・Secret は変更していない。
## レビュー対応

公開ポートの方針は信頼境界の決定のため、`ADR-0032_Local_Stack_Loopback_Only_Ports` を追加した
(AGENTS §1.9)。`07.0_ADR_Index` と compose のコメントから参照している。
