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

```text
$ docker port solvi-postgres-1
5432/tcp -> 0.0.0.0:5433
5432/tcp -> [::]:5433
```

## 実測 2: ネットワーク分離(IP 指定 + 正の対照)

**名前解決の失敗だけでは到達不能の証明にならない。** コンテナ IP を直接指定して確かめ、
同じ IP へ default ネットワークから到達できることを正の対照として併記する。

```text
# 対象の IP(default ネットワーク)
$ docker inspect -f "{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}" solvi-postgres-1
172.19.0.2

# 正の対照 1: default -> postgres:5432(IP 指定)
$ docker run --rm --network solvi_default alpine:3.20@sha256:d9e853e87e55526f6b2917df91a2115c36dd7c696a35be12163d44e6e2a4b6bc sh -c "nc -z -w2 172.19.0.2 5432 && echo REACHABLE"
REACHABLE

# 正の対照 2: Executor の待受ポート 3003 を持つコンテナを default に置く
$ docker run -d --name probe-listener --network solvi_default solvi-executor:latest \
    node -e "require('http').createServer((_,r)=>r.end('ok')).listen(3003,'0.0.0.0')"
$ docker inspect -f "{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}" probe-listener
172.19.0.3
$ docker run --rm --network solvi_default alpine:3.20@sha256:d9e853e87e55526f6b2917df91a2115c36dd7c696a35be12163d44e6e2a4b6bc sh -c "nc -z -w2 172.19.0.3 3003 && echo REACHABLE"
REACHABLE

# 分離ネットワーク(ai)からは IP でも到達できない
$ docker run --rm --network solvi_ai alpine:3.20@sha256:d9e853e87e55526f6b2917df91a2115c36dd7c696a35be12163d44e6e2a4b6bc sh -c "nc -z -w2 172.19.0.2 5432 && echo REACHABLE || echo UNREACHABLE"
UNREACHABLE
$ docker run --rm --network solvi_ai alpine:3.20@sha256:d9e853e87e55526f6b2917df91a2115c36dd7c696a35be12163d44e6e2a4b6bc sh -c "nc -z -w2 172.19.0.3 3003 && echo REACHABLE || echo UNREACHABLE"
UNREACHABLE

# 実際の AI サービス image(python3、import socket 付きの実行可能なコマンド)
$ docker run --rm --network solvi_ai --entrypoint python3 solvi-ai-advisor:latest -c "import socket
try:
    socket.create_connection(('172.19.0.2',5432),2); print('REACHABLE')
except Exception as e: print('UNREACHABLE', type(e).__name__)"
UNREACHABLE TimeoutError
```

補足: 名前解決も失敗する(`getent hosts executor` → `NOT_RESOLVED`)。ただし上のとおり、
**IP 指定でも到達できない**ことを確認済みである。

(注: ローカルの Docker BuildKit は sandbox の制約で `~/.docker/buildx/activity` に書けず失敗するため、
image のビルドのみ `DOCKER_BUILDKIT=0` を使った。コンテナ実行とネットワーク試験は通常どおり。)


**使用したイメージ(固定)**:

| 用途 | 参照 |
|---|---|
| 到達性試験 | `alpine:3.20@sha256:d9e853e87e55526f6b2917df91a2115c36dd7c696a35be12163d44e6e2a4b6bc` |
| Executor の待受対照 | ローカルビルド `solvi-executor:latest`(image ID `52a52711fb08`) |
| AI サービス | ローカルビルド `solvi-ai-advisor:latest`(image ID `c5980dd3417f`) |
| PostgreSQL | `postgres:16.6-alpine@sha256:1d04b9ba…`(compose の固定 digest) |

固定 digest で再実行しても結果は同じ(`REACHABLE` ×2 / `UNREACHABLE` ×2)であることを確認済み。
## 判定

**部分適合(要修正)**

- **適合**: Executor は内部のみ(`expose: 3003`、ホスト非公開)。AI サービスは `ai` ネットワークのみで、
  DB・API・Executor のいずれにも **IP 指定で到達できない**(正の対照つき)。
  seaweedfs と clamav は `127.0.0.1` 束縛。EEコード・ライセンス検証は該当なし。
- **不適合**: 管理口が `0.0.0.0` で公開されている(postgres 5433 / worker 3002 / api metrics 9464 /
  prometheus 9090 / alertmanager 9093 / jaeger 16686・4318 / alert-sink 9466 / ai-advisor 3004)。
  同一ネットワークの他端末から DB と指標・管理口へ到達できる。特に Prometheus は `--web.enable-lifecycle`
  が有効で、HTTP から設定リロードを要求できる。

修正は `seaweedfs` / `clamav` と同じ `127.0.0.1:` 束縛を残りにも適用すること。
本WPでは修正せず、**後続WP `WP-P1-SEC-066`(管理ポートをループバックへ束縛する)** を提案する。

## セキュリティ影響

本WPは検証のみ。認可・RLS・監査・製品コードを変更していない。
`.env`(使い捨ての ci-only 値)はコミットしていない。