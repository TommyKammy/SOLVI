# WP-P1-CI-065 SEC-14 実測記録 (20261206-1735)

## 対象要求

Composable Architecture Standard **SEC-14(MUST)**:

> 外部サービスの直接経路・管理口・非同期経路を含む信頼境界を設計。
> Gatewayを強制点にする場合、迂回不能を確認。EEコード無断利用やライセンス検証回避は禁止。

## 強制点の整理

SOLVI のローカル構成に **Gateway は存在しない**。したがって「Gateway を強制点にする場合」の条項は適用外で、
実際の強制点は **(a) Docker ネットワーク分離** と **(b) 公開ポートの束縛方針** である。

## 実測 1: 公開ポートとネットワーク(`docker compose config --format json`)

| サービス | ホスト公開 | 内部のみ | ネットワーク |
|---|---|---|---|
| postgres | `0.0.0.0:5433` | - | default |
| worker | `0.0.0.0:3002` | - | default |
| api | `0.0.0.0:3001`, `0.0.0.0:9464`(metrics) | - | default |
| web | `0.0.0.0:3000` | - | default |
| executor | **なし** | `3003` | default |
| ai-advisor | `0.0.0.0:3004` | - | **ai のみ** |
| jaeger | `0.0.0.0:16686`, `0.0.0.0:4318` | - | default |
| prometheus | `0.0.0.0:9090` | - | default |
| alertmanager | `0.0.0.0:9093` | - | default |
| alert-sink | `0.0.0.0:9466` | - | default |
| seaweedfs | **`127.0.0.1:9100`** | - | default |
| clamav | **`127.0.0.1:3310`** | - | default |

## 実測 2: ネットワーク分離(実行時)

```text
# 公開ポートの束縛
$ docker port solvi-postgres-1
5432/tcp -> 0.0.0.0:5433
5432/tcp -> [::]:5433

# default ネットワークからは到達できる(データプレーン)
$ docker run --rm --network solvi_default alpine sh -c "nc -z postgres 5432"
REACHABLE

# ai ネットワークからは DB に到達できない
$ docker run --rm --network solvi_ai alpine sh -c "nc -z postgres 5432"
UNREACHABLE

# ai ネットワークからは executor の名前解決すらできない
$ docker run --rm --network solvi_ai alpine sh -c "getent hosts executor"
NOT_RESOLVED

# 実際の AI サービス(ビルドした image)を ai ネットワークで起動して確認
$ docker run -d --name probe-advisor --network solvi_ai solvi-ai-advisor:latest
$ docker inspect probe-advisor --format "{{range $k,$v := .NetworkSettings.Networks}}{{$k}} {{end}}"
solvi_ai
$ docker exec probe-advisor python -c "socket.create_connection(('postgres',5432),2)"
UNREACHABLE gaierror
$ docker exec probe-advisor python -c "socket.create_connection(('executor',3003),2)"
UNREACHABLE gaierror
$ docker exec probe-advisor python -c "socket.create_connection(('api',3001),2)"
UNREACHABLE gaierror
```

(注: ローカルの Docker BuildKit は sandbox の制約で `~/.docker/buildx/activity` に書けず失敗したため、
image のビルドのみ `DOCKER_BUILDKIT=0` を使った。コンテナの実行とネットワーク試験は通常どおり。)

## 判定

**部分適合(要修正)**

- **適合**: Executor は内部のみ(`expose: 3003`)、AI サービスは `ai` ネットワークのみで DB・API・Executor に
  到達できない(実測)。seaweedfs と clamav は `127.0.0.1` 束縛。EEコード・ライセンス検証は該当なし。
- **不適合**: 管理口が `0.0.0.0` で公開されている(postgres 5433 / worker 3002 / api metrics 9464 /
  prometheus 9090 / alertmanager 9093 / jaeger 16686・4318 / alert-sink 9466 / ai-advisor 3004)。
  同一ネットワークの他端末から DB と指標・管理口へ到達できる。特に Prometheus は `--web.enable-lifecycle`
  が有効で、HTTP から設定リロードを要求できる。

修正は `seaweedfs` / `clamav` と同じ `127.0.0.1:` 束縛を残りにも適用すること。
本WPでは修正せず、**後続WP `WP-P1-SEC-066`(管理ポートをループバックへ束縛する)** を提案する。

## セキュリティ影響

本WPは検証のみ。認可・RLS・監査・製品コードを変更していない。
`.env`(使い捨ての ci-only 値)はコミットしていない。
