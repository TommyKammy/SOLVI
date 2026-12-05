# WP-P1-CI-032 検証記録 (20261205-1710)

## 目的

Fit & Gap で **Needs Validation** と判定した MUST のうち、DB 依存の検証が未実行だったものを、CI と同じ条件で実行して判定する。コード・テスト・Migration・CI 設定は変更しない。

## 環境

| 項目 | 値 |
|---|---|
| ホスト | macOS / Docker server arch = **arm64** |
| イメージ | CI と同じ digest を **`--platform=linux/amd64`** で取得(arm64 manifest が無いため) |
| PostgreSQL | `postgres:16.6-alpine@sha256:1d04b9ba1d4996401f2552b51beda8187f175c0645c091e4781134fc9c9a3eef` |
| ClamAV | `clamav/clamav:1.4.3@sha256:75fb5fd95fcbe1d7e6d240c369c1572b686ee2c95949d1042b5148de8eddebb4` |
| SeaweedFS | `chrislusf/seaweedfs:4.52@sha256:57877e32bb90073b37dc109b438ba66e84fd5ed9ced5f5c04f56444ef243ce59` |
| DB | `solvi_wp021_wp020_wp019_wp018_wp015_test`(CI と同じ) / 追加で `solvi` |
| 資格情報 | この検証のための使い捨て(実資格情報ではない) |
| データ | `db:seed` の合成データのみ(実PIIなし) |

**観察**: `postgres:16.6-alpine` の固定 digest は amd64 専用で、arm64 ホストではそのまま取得できない(`no matching manifest for linux/arm64/v8`)。同一 digest を `--platform=linux/amd64` で取得し、エミュレーションで実行した。CI は amd64 のため、検証対象としては同一。

## 実行したコマンドと結果

```text
$ node tools/ensure_buckets.mjs                  → exit 0
$ npm run db:migrate                             → exit 0(43 件を適用)
$ node tools/bootstrap_roles.mjs                 → exit 0(solvi_app / solvi_executor)
$ npm run db:seed                                → exit 0(合成データ)
$ npm run check:rls                              → exit 0(全テーブル判定。非組織テーブルの注記5件)
$ CI=true GITHUB_ACTIONS=true npm run test:security -- --exclude tests/security/user-directory-consistency.test.ts
                                                 → exit 0 / Test Files 44 passed / Tests 1181 passed (253.75s)
$ (DB solvi)npm run db:migrate + npx vitest run tests/security/user-directory-consistency.test.ts
                                                 → exit 0 / Test Files 1 passed / Tests 10 passed
$ npm run db:rollback && npm run db:migrate && npm run db:status
                                                 → exit 0(reverting 0043 → ok / 1 件適用 / status 正常)
```

### 保留中の [[WP-P1-SEC-028]] の DB テスト

```text
$ (wp/WP-P1-SEC-028 のワークツリーで)
npx vitest run tests/security/ticket-list.test.ts tests/security/ticket-routes.test.ts
→ exit 0 / Test Files 2 passed / Tests 46 passed
```

**NOTE(環境)**: 最初の実行は失敗した。原因は作業ツリーの `node_modules` を main リポジトリへのシンボリックリンクにしていたため、`@solvi/shared` が二重に解決され、テストの `runWithContext` とサービスの `getContext` が別インスタンスになったこと。ワークツリー内で `npm ci` してから再実行し、全件通過した。**製品コードの欠陥ではない。**

## Needs Validation 10件の判定

| 標準ID | 項目 | 今回の判定 | 根拠 |
|---|---|---|---|
| SEC-02 | default deny / fail closed | **合格**(要検証→実行済み) | `check:rls` exit 0 + security 1181件 pass(実際の PG で RLS・ロール・越境を実行) |
| SEC-14 | 外部経路・Gateway 迂回 | 未実行 | docker compose 全スタック(メトリクス公開・ネットワーク)を起動していない。本検証は DB/API テストのみ |
| DAT-05 | バックアップ・復元 | 未実行 | 別ホスト・実サイズの restore drill は環境要件が異なる(WP-P1-BCK-007 / G1-8) |
| ARC-08 | 採用済み/未検証の区別 | 未実行 | 文書統制の判断(A2)であり、コード実行では決まらない |
| UI-01 | 認可済みDTO・破棄 | 未実行 | ブラウザ実挙動(下書き破棄・401/403)は本検証の対象外 |
| AI-02 | RAG 権限の事前強制 | 未実行 | RAG 未実装 |
| AI-03 | AI停止時の手動継続 | 未実行 | AI 経路が未接続(Core から呼び出し0件) |
| ENG-04 | 負の試験・未実行の区別 | **部分的に合格**(証跡を追加) | DB スイートと rollback 往復を実行し証跡化。CI のカバレッジ/E2E/a11y 未配線は未解決 |
| OPS-01 | 停止・遅延・上限 | 未実行 | backpressure/劣化運転は別途設計。SLO 配線検証はスタック起動が必要 |
| OPS-02 | 運用記録 | 未実行 | オンコール・本番配備プロファイルの判断が残る |

## 検証で分かったこと(欠陥ではなく判断材料)

1. **ベースラインのスイートは緑でも、SEC-06/07 の不整合は検出できていなかった。** 44/44 pass は「既存テストが固定している挙動がそのまま」であることを示すだけで、一覧と詳細の可視集合の食い違いはテストに存在しなかった。[[WP-P1-SEC-028]] が追加するテストがこれを固定する。
2. CI 専用の前提: `knowledge-pagination` は `CI=true` / `GITHUB_ACTIONS=true` / `localhost:5432` / 既知の DB 名を要求し、条件が違うとセットアップ段階で落ちる(ローカル再現手順として記録)。
3. arm64 開発機では CI の固定 digest を `--platform=linux/amd64` で取得する必要がある。**runbook に未記載**(小さな文書WPの候補)。

## 後片付け

`solvi-verify-pg` / `solvi-verify-s3` / `solvi-verify-clamav` を `docker rm -f` で削除済み。

## 変更したファイル

なし(コード・テスト・Migration・CI 設定は無変更)。本記録と §13 のみ。
