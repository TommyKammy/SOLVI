---
project: SOLVI
doc_id: "WP-P1-SEC-028"
title: "監査者ロールの組織可視集合を一覧と詳細で一致させる"
category: "06_WorkPackages"
type: "workpackage"
status: "baseline"
version: "0.1.0"
created: "2026-12-05"
updated: "2026-12-05"
owner: "SOLVI Product Team"
tags: ["workpackage", "p1", "security", "authorization"]
source_of_truth: true
implementation_status: "not-started"
story_points: 5
risk: "high"
workstream: "SEC"
phase: "P1"
requirement_ids: ["NFR-SEC-001", "NFR-SEC-002"]
depends_on: ["WP-P1-DATA-002", "WP-P2-TKT-001", "WP-P1-DEV-026"]
aliases: ["WP-P1-SEC-028"]
---

# WP-P1-SEC-028: 監査者ロールの組織可視集合を一覧と詳細で一致させる

| 項目 | 値 |
|---|---|
| Phase | P1 |
| Workstream | SEC |
| Risk | high |
| Story Points | 5 |
| Suggested Owner | Security Reviewer |
| Parallelizable | No(認可の判定を共有する。チケットの可視性に触れるWPと同時に進めない) |
| Gate | Gate 1 |

## 1. Purpose

チケットの閲覧権限は、**一覧と詳細で別々の場所に書かれている**。

- 一覧の可視ロール: `services/api/src/modules/ticket/ticket-query.ts:16-22` の `ORGANIZATION_WIDE_ROLES` は `platform_auditor` を含む。
- 詳細の可視ロール: `services/api/src/modules/ticket/ticket.service.ts:135-137` の `READ_POLICY` は `platform_auditor` を含まない。対象外は `requireAccess` で 404(存在秘匿)になる。
- 同じ一覧が `collaboration.service.ts:80` と `relation.service.ts:47` にも**写されて**いる(値は `READ_POLICY` と同じ)。

一方、組織の切替は `services/api/src/common/authz/authz.ts:126-137` の `assertCanSwitchOrganization` が `platform_admin` と `platform_auditor` の両方に許可している。したがって `platform_auditor` は組織の文脈で操作でき、**一覧では組織の全チケット(件名・依頼者など)を見られ、詳細を開くと 404 になる**。一覧と詳細で可視集合が一致しない状態で、一覧の方が広い。

NFR-SEC-001(Organization境界の二層防御)と NFR-SEC-002(最小権限)に照らし、これは**拒否する側に揃えるべき不整合**である。本WPは次を行う。

1. チケットの閲覧ポリシーを**1か所**に寄せ、一覧・詳細・コラボレーション・関連付けが同じ定義を使う。
2. `platform_auditor` の扱いを **fail closed** に揃える(暫定: 一覧から外す)。判断と再検討条件を [[00.6_Decision_Register]] に記録する。
3. `platform_auditor` の組織文脈を持つ経路を**全エンドポイント横断で棚卸し**し、同じ不整合が他にも無いことを確かめる。

### 暫定の判断(fail closed)

`platform_auditor` は「組織をまたいで監査するロール」であり、組織内のチケット一覧を読む必要はない、という前提を置く。これは**製品判断ではなく安全側の暫定**である。拡張が必要なら、可視範囲・監査目的・保持を定めた後続WPで行う(本WPでは拡張しない)。

## 2. Requirement IDs

`NFR-SEC-001`, `NFR-SEC-002`

## 3. Dependencies

[[WP-P1-DATA-002]](Organization/Role schemaとRLS。Done)、[[WP-P2-TKT-001]](Ticket DomainとState Machine。Done)、[[WP-P1-DEV-026]](本WPの起票。Review)

前提: [[ADR-0015_Organization_Isolation_and_RLS]] が accepted。RLS は既定の防御であり、本WPは API 認可の側を直す(二層のどちらも緩めない)。

## 4. Scope / Allowed Paths

- `services/api/src/modules/ticket/ticket-visibility-policy.ts`(新規。単一の定義)
- `services/api/src/modules/ticket/ticket-query.ts`
- `services/api/src/modules/ticket/ticket.service.ts`
- `services/api/src/modules/ticket/collaboration.service.ts`
- `services/api/src/modules/ticket/relation.service.ts`
- `services/api/src/modules/ticket/ticket.routes.ts`(可視判定の出力が変わる場合のみ)
- `services/api/src/common/authz/authz.ts`(`assertCanSwitchOrganization` の対象ロールを見直す場合のみ)
- `tests/unit/ticket-visibility-policy.test.ts`(新規。DB不要)
- `tests/unit/ticket-search-state-prefix.test.ts`(§4 追記。下記)
- `tests/unit/ticket-search-workload.test.ts`(§4 追記。下記)
- `tests/security/ticket-list.test.ts`
- `tests/security/ticket-routes.test.ts`
- `docs/planning/00_Index/00.6_Decision_Register.md`
- `docs/planning/06_WorkPackages/P1_Foundation/WP-P1-SEC-028.md`
- `evidence/WP-P1-SEC-028/`

### §4 追記(2026-12-05、実装中に判明)

`tests/unit/ticket-search-state-prefix.test.ts` と `tests/unit/ticket-search-workload.test.ts` は、**旧い不整合な可視前提**(= `platform_auditor` を組織全体の参照者として扱う)を固定していた。fail closed への変更に伴い、skip・削除ではなく新しい期待へ更新する必要がある。実装中に判明した必須の随伴変更であり、§4 に追記する。**POの承認を得た**(下記「§4 追記の承認記録」)。

### §4 追記(2026-12-05、性能基準の移動に伴う必須の随伴変更)

- `tools/performance/runtime.mjs`
- `tests/unit/performance-runtime.test.ts`
- `docs/planning/03_Requirements/03.18_Requirements_Traceability_Matrix.md`
  (新しい検査ファイルが要求IDを名指しするため、Status の導出値を更新する)

理由: 本WPは `ticket-query.ts` を必ず変更する。性能ハーネスは「WP053 が測る実装」を
`LEGACY_SEARCH_049_BASELINE`(旧 `ticket-query.ts` のバイト列)に固定しており、
変更すると `tests/unit/performance-runtime.test.ts` が落ちる(実測: 1 failed)。

**承認のすり替えはしない。** 新しい現物を `SEARCH_STATIC_BASIS.sourceSha256` に記録するが
`approved: false` とし、WP053 の静的準備は `SEARCH_STATIC_BASIS_NOT_APPROVED` で
fail closed に停止する。承認入力の作り直しと承認者の記録は [[WP-P2-PERF-060]] で行う
(DEC-009 の置き換え側)。本WPが変えるのは「測る実装の同一性チェックの対象」だけであり、
性能目標値・閾値・計測結果は変えない。

**POの承認を得た**(下記「§4 追記の承認記録」)。

### §4 追記の承認記録

**2026-12-05、Product Owner が上記の §4 追記3件を承認した**(PR #35 のレビュー)。

1. `tests/unit/ticket-search-state-prefix.test.ts` / `tests/unit/ticket-search-workload.test.ts`
   — 旧い不整合な可視前提を固定していた検査の更新
2. `tools/performance/runtime.mjs` / `tests/unit/performance-runtime.test.ts`
   — WP053 が測る実装の基準移動と fail closed
3. `docs/planning/03_Requirements/03.18_Requirements_Traceability_Matrix.md`
   — 新しい検査ファイルによる Status 導出値の更新

承認の範囲は「`ticket-query.ts` の可視修正に伴う随伴変更」に限る。WP053 の承認入力の
再作成と再承認は含まない([[WP-P2-PERF-060]])。

## 5. Out of Scope

- `platform_auditor` への可視範囲の**拡張**(一覧も詳細も見せる方向の変更)。製品判断であり、本WPでは行わない。必要なら後続WPを起票する。
- RLS ポリシーと DB ロールの変更(Migration は無い)。
- `platform_admin` の組織切替の実装(現状はテスト参照のみで未配線。fail closed のまま)。
- 監査イベントのスキーマ変更、監査閲覧(`audit-events.routes.ts`)の範囲変更。
- 他ドメイン(ナレッジ・資産・変更・カタログ)の同種監査。棚卸しは行うが、修正は各ドメインのWPに分ける。

## 6. Deliverables

- `ticket-visibility-policy.ts`: チケットの閲覧ロールと所有者可否を1か所で定義する。`READ` と `TRANSITION` を混ぜない(遷移は従来どおり別)。一覧・詳細・コラボレーション・関連付けはこの定義だけを参照する。
- `ticket-query.ts`: 一覧の可視ロールを自前の配列で持たず、共有定義を使う。
- `ticket.service.ts` / `collaboration.service.ts` / `relation.service.ts`: 写しの配列を削除し、共有定義を使う(値の重複を無くす)。
- テスト:
  - `tests/unit/ticket-visibility-policy.test.ts`: `RoleCode` の全値について、**一覧の可視ロールと詳細の可視ロールが同一**であることを表明する(定義が分岐したら落ちる)。
  - `tests/security/ticket-list.test.ts`: `platform_auditor` の一覧が組織全件を返さないこと、詳細は 404 であること。`auditor`(組織監査)は従来どおり一覧・詳細とも見えること。`agent`/`org_admin`/`platform_admin` の挙動が変わらないこと。
- `00.6_Decision_Register.md`: 暫定判断(1行)と再検討条件(「組織横断の監査要件が定義された時点」)。
- 棚卸しの記録: `platform_auditor` が現れる全ての組織文脈エンドポイントを列挙し、それぞれ「一覧/単体で可視集合が一致するか」を表にする(Evidence に置く)。
- Evidence: `evidence/WP-P1-SEC-028/<YYYYMMDD-HHMM>/README.md`。

## 7. Acceptance Criteria

- [ ] チケットの閲覧ロールの定義が1か所だけになり、`grep` で同じ配列の写しが0件になる(遷移用の定義を除く)
- [ ] `npx vitest run tests/unit/ticket-visibility-policy.test.ts` が全件通る
- [ ] `tests/security/ticket-list.test.ts` と `tests/security/ticket-routes.test.ts` が、既存のDB環境で全件通る(実行は検証ゲートで行い、未実行のままDoneにしない)
- [ ] `platform_auditor` の一覧は組織のチケットを返さず、詳細は 404 になる(テストで固定)
- [ ] `auditor`、`agent`、`org_admin`、`platform_admin` の可視範囲が変わらない(既存テストで固定)
- [ ] `platform_auditor` の組織文脈エンドポイントの棚卸し表が Evidence にあり、全行に判定(一致/不一致/対象外)と根拠ファイル行が付いている
- [ ] `00.6_Decision_Register.md` に暫定判断と再検討条件が記録されている
- [ ] `npm run lint`、`npm run typecheck`、`npm run check:architecture` が通る
- [ ] 人間のセキュリティレビューを受けている(AGENTS.md §1.16。自己レビューは代替にならない)

## 8. Verification and Evidence

- 実行: `npx vitest run tests/unit/ticket-visibility-policy.test.ts`、`npm run test:security -- tests/security/ticket-list.test.ts tests/security/ticket-routes.test.ts`(DB必須)、`npm run lint`、`npm run typecheck`、`npm run check:architecture`。
- DB を要する検証は、PostgreSQL を起動した環境で実行する。**実行できない場合は「未実行」と明記し、Done にしない**。
- Evidence には、棚卸し表・実行コマンド・結果・commit SHA・日時を残す。

## 9. Security and Audit

- 認可の変更である。**fail closed** を選ぶ(可視範囲を広げる変更はしない)。
- 影響: `platform_auditor` の一覧可視が無くなる。これは「見えすぎていたものを戻す」変更であり、秘密の新規開示は生じない。
- 監査: 拒否は既存の `DenialRecorder` の経路を通る。監査イベントの型は追加しない。
- 人間のセキュリティレビューが必須(AGENTS.md §1.16)。CODEOWNERS の対象。
- RLS は変更しない。API 認可の変更のみ。

## 10. Rollback / 失敗時の扱い

- 本WPのPRを revert する(コードのみ。Migration は無い)。revert すると一覧と詳細の不整合が戻るため、revert の理由をPRに残し、代替の暫定策(例: 一覧の SQL で `platform_auditor` を除外する1行)を先に入れるかどうかを判断する。
- DB テストが通らない場合、**Done にしない**。原因が本WPか既存かを切り分け、既存なら別途報告する。

## 11. Codex app Prompt

- 読む正本: 本WP、[[ADR-0015_Organization_Isolation_and_RLS]]、[[00.6_Decision_Register]]、`02.18_Organization_Data_Model_and_RLS`(baseline)、`services/api/src/common/authz/authz.ts`、`ticket-query.ts`、`ticket.service.ts`。
- 手順:
  1. 不整合を再現する(一覧の可視ロールと詳細の `READ_POLICY` の差、`assertCanSwitchOrganization` の許可対象)。
  2. 可視ポリシーを1か所へ寄せる。**値は現行の詳細側に合わせる**(fail closed)。
  3. 単体テストで「一覧=詳細」を固定し、セキュリティテストで `platform_auditor` の不可視を固定する。
  4. 組織文脈エンドポイントの棚卸し表を作る。
  5. 決定台帳に暫定判断を記録する。
- やってはいけないこと:
  - `platform_auditor` の可視範囲を広げること(製品判断)。
  - RLS を無効化・緩和すること。
  - 落ちるテストを skip・削除すること。
  - 404 を 403 に変えて存在を開示すること。

## 12. Definition of Done

- [ ] §7 をすべて満たす
- [ ] §13 に変更ファイル、Migration の有無(無い)、rollback、実行コマンドと結果、§7 の充足状況、セキュリティ影響、未解決事項を記録
- [ ] 人間のセキュリティレビュー
- [ ] 未解決の Critical/High がない

## 13. Execution Log

| Date | Actor | Commit/PR | Result | Evidence | Notes |
|---|---|---|---|---|---|
| 2026-12-05 | lead (DeepSeek Harness) | 起票 | Review | `evidence/WP-P1-DEV-026/20261205-1608/README.md` | ガバナンスWPで起票 |
| 2026-12-05 | impl-sec-028 (DeepSeek Harness) | (本ブランチ、未マージ) | **Blocked** | `evidence/WP-P1-SEC-028/20261205-1618/README.md` | 下記 |

### 2026-12-05 実装(マージ不可 / 性能再現ガードと衝突)

**変更ファイル**: 新規 `ticket-visibility-policy.ts`、`ticket-query.ts`、`ticket.service.ts`、`collaboration.service.ts`、`relation.service.ts`、テスト4本(新規2・更新2)、`tests/unit/ticket-search-state-prefix.test.ts` と `tests/unit/ticket-search-workload.test.ts`(§4 追記)、`00.6_Decision_Register.md`(DEC-010)。

**Migration**: なし。rollback は PR の revert。

**検証**: `npx vitest run tests/unit/ticket-visibility-policy.test.ts` 26 passed、`npm run typecheck` exit 0、`npm run check:architecture` exit 0(287ファイル)、変更ファイル単体の eslint exit 0。全体 `npx vitest run tests/unit` は **1 failed / 4944 passed / 26 skipped**。

**失敗(マージ阻害)**: `tests/unit/performance-runtime.test.ts` の `WP053 fixed static preparation and reader > permits only WP053 and binds its container/source guard to the fixed049 bytes`。`tools/performance/runtime.mjs` の `assertSearch049ProductSource` が **`ticket-query.ts` の現物バイト列**を WP-P2-PERF-049 時点の sha256 に固定している。可視ロールの修正は `ticket-query.ts` の変更を避けられないため、このガードが落ちる。

**未解決(要判断)**: 性能再現ガードの基準をどう更新するか。(a) WP-P2-PERF-060 で現行コミット基準へ再基準化する(既存の skip コメントと DEC-009 が示す方向)まで本WPを待たせる、(b) ガードを「版付きの製品ソース」に変える(性能測定の再実施が必要)、(c) 可視修正を `ticket-query.ts` 以外の経路で行う(一覧と詳細の単一ポリシー原則を崩すため非推奨)。**PO/性能担当の判断なしに基準値を書き換えない。**

**DB依存テスト**: ~~未実行~~ → **2026-12-05 に実行済み**。[[WP-P1-CI-032]] が CI と同じ PostgreSQL(amd64 エミュレーション)を起動し、`tests/security/ticket-list.test.ts` と `tests/security/ticket-routes.test.ts` の **46 tests を全件 pass** した(証跡: `evidence/WP-P1-CI-032/20261205-1710/README.md`)。これにより Done を阻むものは性能再現ガードの1件だけになった。

**セキュリティ影響**: 認可の変更。`platform_auditor` の組織内チケット一覧可視を外す(fail closed、DEC-010)。秘密の新規開示は生じない。人間のセキュリティレビュー必須(AGENTS.md §1.16)。

### 2026-12-05 マージ可能化(性能基準の移動 / fail closed)

- `main`(8493f99)へ rebase。実装の衝突は無し。
- **性能ハーネスの基準移動**: `SEARCH_STATIC_BASIS` を追加し、新しい現物
  (`ticket-query.ts` の sha256 `c8493ea3…`)を記録した。ただし `approved: false` とし、
  WP053 の静的準備は `SEARCH_STATIC_BASIS_NOT_APPROVED` で停止する(fail closed)。
  `LEGACY_SEARCH_049_BASELINE`(履歴上の固定049制御)は変更していない — 050/051 はそのまま。
  測る実装が動いたことを検査が検知できるよう、`tests/unit/performance-runtime.test.ts` は
  「現物の sha256 が `sourceSha256` と一致すること」と「承認までは走らないこと」を固定する。
- 変更ファイル: `tools/performance/runtime.mjs` / `tests/unit/performance-runtime.test.ts`
  (§4 追記。上記)。
- 検証:
  ```bash
  npx vitest run tests/unit                                  # 128 files / 4995 passed / 26 skipped
  npx vitest run tests/security/ticket-list.test.ts tests/security/ticket-routes.test.ts  # 46 passed
  npm run typecheck / npm run lint / npm run check:all        # すべて成功
  npm run test:security -- --exclude tests/security/user-directory-consistency.test.ts  # 44 files
  ```
- 未解決: WP053 の承認入力の作り直しと承認([[WP-P2-PERF-060]])。それまで WP053 の静的準備は
  実行できない(fail closed)。性能目標値・閾値は変えていない。
- **§4 追記の承認**: 2026-12-05、Product Owner が3件の §4 追記を承認した(上記「§4 追記の承認記録」)。
