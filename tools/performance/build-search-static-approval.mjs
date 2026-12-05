#!/usr/bin/env node
/**
 * WP-P2-PERF-060: WP053 の承認入力を**現行コミット基準で**作り直す。
 *
 * 失われた旧承認(evidence/WP-P2-PERF-053/20261006-approval/)は復元できないため、
 * 比較の入力を固定の規則で作り直し、PO の承認を得る。生成物は再現可能でなければならない
 * (同じコミットから同じバイト列)。
 *
 * 生成するもの:
 * - corpus.json: 32 documents / 32 keywords / 10 additionalPairs(検索の等価性を測る固定コーパス)
 * - sources.json: 証明が依存する12のソース成果物と sha256
 * - inputs.json: 上記の束縛、規則(AGENTS)、承認時点の evidence 在庫
 *
 * 使い方: node tools/performance/build-search-static-approval.mjs
 */
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const approvalDir = 'evidence/WP-P2-PERF-060/20261206-approval';
const excludedEvidencePaths = ['evidence/WP-P2-PERF-053', approvalDir];

const sha = (value) => createHash('sha256').update(value).digest('hex');

/**
 * 固定コーパス。**並びも含めて固定**する(順序を変えると別の承認になる)。
 * ASCII と日本語を混ぜ、matrix(32×32)と additional(10)の両方を賄う。
 */
const documents = [
  'create index concurrently on search posting',
  'postgres trigram gin index for ticket search',
  'ticket number TKT-000001 subject body',
  'the quick brown fox jumps over the lazy dog',
  'a',
  'ab',
  'abc',
  'prefix search with a short token',
  'combined subject and body projection',
  'needle qxzneedle inside a ticket body',
  'another needle jkv inside a ticket body',
  'uppercase ABC and lowercase abc in one document',
  'wildcard percent % and underscore _ characters',
  'trailing spaces are preserved   ',
  'repeated repeated repeated repeated tokens',
  'mixed mixed CASE case Tokens tokens here',
  'チケット検索の対象になる本文です',
  '経費精算の申請について確認をお願いします',
  '請求書の添付ファイルを確認しました',
  '東京都渋谷区の配送状況について',
  'インシデント対応の記録をまとめます',
  'ナレッジベースの記事を更新しました',
  '承認フローの設定を変更しました',
  '障害復旧の手順を確認してください',
  '日本語とEnglishが混在する文書です',
  '全角スペースを含む　文書です',
  '絵文字😀を含む文書です',
  '結合文字 e\u0301 を含む文書です',
  '長い文書の確認用に同じ語を繰り返します 検索 検索 検索',
  '数字 12345 と記号 !@#$%^&*() を含む',
  'null ではない空でない文書',
  '最後の文書です final document',
];

const keywords = [
  'index',
  'trigram',
  'ticket',
  'search',
  'quick',
  'abc',
  'qxzneedle',
  'jkv',
  'combined',
  'repeated',
  'チケット',
  '経費',
  '検索',
  '文書',
  'absent-token-01',
  'absent-token-02',
  'absent-token-03',
  'absent-token-04',
  'absent-token-05',
  'zzz',
  'qqq',
  'xyz',
  'TKT',
  'fox',
  'lazy',
  'needle',
  'ABC',
  'percent',
  'mixed',
  '数字',
  '記号',
  'final',
];

/**
 * keyword が document に現れる追加ペア(required=true)。
 *
 * **キーワードは3文字以上にする。** 2文字以下は trigram を作れず fallback=short になり、
 * `required=true` の比較が `candidateUsed=false` で落ちる(2026-12-06 の実測で確認)。
 */
const additionalPairs = [
  { document: '東京都の経費精算', keyword: '経費精算' },
  { document: 'チケット検索の高速化', keyword: '高速化' },
  { document: 'incident response ticket', keyword: 'ticket' },
  { document: 'trigram matching works', keyword: 'trigram' },
  { document: 'qxzneedle appears here', keyword: 'qxzneedle' },
  { document: 'mixed CASE Tokens', keyword: 'Tokens' },
  { document: '請求書と領収書', keyword: '請求書' },
  { document: 'ナレッジベースの更新', keyword: 'ナレッジ' },
  { document: 'abc prefix match', keyword: 'abc' },
  { document: '最終確認 final check', keyword: 'final' },
];

/**
 * 証明が依存する12のソース。**この一覧を変えると承認が変わる。**
 * CLI 自身は含めない(承認の定数を含むため、生成のたびに自分のハッシュが動く)。
 */
const sources = [
  'services/api/src/modules/ticket/ticket-query.ts',
  'services/api/src/modules/ticket/ticket-visibility-policy.ts',
  'services/api/src/modules/ticket/ticket.service.ts',
  'services/api/src/modules/ticket/relation.service.ts',
  'services/api/src/modules/ticket/collaboration.service.ts',
  'services/api/src/modules/ticket/overview-query.ts',
  'services/api/src/common/authz/authz.ts',
  'db/migrations/0008_search_and_sla.sql',
  'tools/performance/search-static-analysis.mjs',
  'tools/performance/runtime.mjs',
  'tools/performance/run-baseline.mjs',
  'packages/shared/src/ticket/state-machine.ts',
];

function evidenceInventory() {
  const prior = [];
  function walk(path) {
    for (const entry of readdirSync(resolve(root, path), { withFileTypes: true })) {
      const child = path + '/' + entry.name;
      if (excludedEvidencePaths.includes(child) || entry.isSymbolicLink()) continue;
      if (entry.isDirectory()) walk(child);
      else if (entry.isFile()) prior.push([child, sha(readFileSync(resolve(root, child)))]);
    }
  }
  walk('evidence');
  prior.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
  return prior;
}

function main() {
  const corpus = JSON.stringify({ documents, keywords, additionalPairs }, null, 2) + '\n';
  const corpusSha256 = sha(corpus);
  const manifest = {
    sourceArtifacts: sources.map((path) => ({
      path,
      sha256: sha(readFileSync(resolve(root, path))),
    })),
  };
  const manifestBytes = JSON.stringify(manifest, null, 2) + '\n';
  const rulesPath = 'docs/planning/AGENTS.md';
  const rulesSha256 = sha(readFileSync(resolve(root, rulesPath)));
  const prior = evidenceInventory();
  const input = {
    schemaVersion: 1,
    workPackage: 'WP-P2-PERF-053',
    approvedBy: 'WP-P2-PERF-060',
    corpus: { path: approvalDir + '/corpus.json', sha256: corpusSha256 },
    sourceManifest: { path: approvalDir + '/sources.json', sha256: sha(manifestBytes) },
    rules: { path: rulesPath, sha256: rulesSha256 },
    priorEvidence: { regularFiles: prior.length, sha256: sha(JSON.stringify(prior)) },
  };
  const inputBytes = JSON.stringify(input, null, 2) + '\n';

  mkdirSync(resolve(root, approvalDir), { recursive: true });
  writeFileSync(resolve(root, approvalDir, 'corpus.json'), corpus);
  writeFileSync(resolve(root, approvalDir, 'sources.json'), manifestBytes);
  writeFileSync(resolve(root, approvalDir, 'inputs.json'), inputBytes);
  console.log('corpusSha256 ' + corpusSha256);
  console.log('inputsSha256 ' + sha(inputBytes));
  console.log('sourcesSha256 ' + input.sourceManifest.sha256);
  console.log('priorEvidenceFiles ' + prior.length);
  console.log('priorEvidenceSha256 ' + input.priorEvidence.sha256);
}

main();
