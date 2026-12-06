---
project: SOLVI
doc_id: "ADR-0032_Local_Stack_Loopback_Only_Ports"
title: "ローカルスタックの公開ポートはループバックに限定する"
category: "07_ADR"
type: "adr"
status: "accepted"
version: "0.1.0"
created: "2026-12-06"
updated: "2026-12-06"
owner: "Product Owner + Security Reviewer"
tags: ["adr", "security", "network", "local"]
source_of_truth: true
implementation_status: "not-started"
---

# ADR-0032: ローカルスタックの公開ポートはループバックに限定する

## Status

`accepted`(2026-12-06 起票。本ADRは WP-P1-SEC-066 のPRと同時にレビューされ、
マージをもって承認とする。ネットワーク設定の変更であり、AGENTS.md §1.16 の人間レビューの対象である)。

これは [[ADR-0018_Deployment_Baseline]] の「ローカルは Docker Compose」を変えず、
**compose がホストへ公開するときの束縛アドレスの方針**を決める。

## Context

SEC-14(MUST: 外部サービスの直接経路・管理口・非同期経路を含む信頼境界を設計し、
Gateway を強制点にする場合は迂回不能を確認する)を [[WP-P1-CI-065]] で実測した結果、
次の2つが分かった。

1. **成立している点**: Executor は `expose: 3003` のみでホストへ公開されていない。
   AI サービスは `ai` ネットワークのみに属し、IP を指定しても DB・API・Executor に到達できない。
2. **成立していない点**: 管理口が `0.0.0.0` で公開されていた
   (postgres 5433 / worker 3002 / api metrics 9464 / prometheus 9090 / alertmanager 9093 /
   jaeger 16686・4318 / alert-sink 9466 / ai-advisor 3004 / web 3000 / api 3001)。
   同一ネットワークの他端末から DB と管理 UI に到達でき、Prometheus は `--web.enable-lifecycle` により
   HTTP から設定リロードを要求できた。

同じ compose の中で `seaweedfs` と `clamav` は既に `127.0.0.1:` 束縛を採っており、**方針が揃っていなかった**。

## Decision

1. `docker-compose.yml` がホストへ公開する**すべてのポートを `127.0.0.1` に束縛**する。
2. LAN から見せたい場合は `docker-compose.override.yml` などで**明示的に上書き**する(既定では見せない)。
   暗黙に `0.0.0.0` で出す既定値は置かない。
3. コンテナ内の待受ポート(`API_PORT` 等)は変えない。変えるのは**ホスト側の束縛アドレス**だけである。
4. Prometheus の `--web.enable-lifecycle` は使わない(リポジトリ内に `/-/reload` を呼ぶ箇所が無い)。

## Alternatives

- **管理口だけをループバックにする**: アプリの入口(web/api)は LAN に残す案。
  「ローカル開発用」という位置づけと、既存の seaweedfs/clamav の方針に照らすと、
  入口だけ残す理由が無い(スマートフォンでの確認は override で明示すればよい)ため採らない。
- **ホストのファイアウォールで塞ぐ**: リポジトリの外の設定になり、複製できない。
  compose に方針を書く方が再現性が高いため採らない。

## Consequences

- 既定の `docker compose up` は、同じ端末のブラウザとツールからは従来どおり使える
  (`http://localhost:3000` 等は `127.0.0.1` に解決される)。
- LAN 上の別端末から UI を開く場合は、利用者が override を書く必要がある(明示的な操作になる)。
- CI は compose を使わず、自分のサービス/ポートで動くため影響しない。
- セキュリティ境界は「ホストのループバック」になり、管理口は境界の内側に収まる。

## Verification

- `docker compose config --format json` で公開ポートの束縛アドレスを列挙し、**非ループバック 0 件**を確認する。
- `docker compose up -d postgres` の後、`127.0.0.1:5433` へ接続できることを確認する(機能が壊れていない)。

## References

[[WP-P1-CI-065]](SEC-14 の実測) / [[WP-P1-SEC-066]](本ADRの実装) /
[[ADR-0018_Deployment_Baseline]] / [[ADR-0028_Local_Object_Storage_Replacement]]
