#!/usr/bin/env node
/**
 * WPの「Allowed Paths」検査(AGENTS.md §2.3・§1.11)。
 *
 * 2つのモードがある。
 *
 *  1. 宣言の検査(既定、`node tools/check_allowed_paths.mjs`)
 *     `status: baseline|accepted` のWPが `## 4. Scope / Allowed Paths` を
 *     1件以上のパスで宣言し、そのパスがリポジトリ構造に根ざしていることを検査する。
 *  2. 差分の検査(`--changed --wp <WP ID> [--base <git ref>]`)
 *     `git diff --name-only <base>...HEAD` の各ファイルが `--wp` の §4 に
 *     含まれることを検査する。base 省略時は `git merge-base HEAD origin/HEAD` を使う。
 *
 * **黙って飛ばさない。** 次のいずれも失敗する(ゲートを緑にするために弱めない)。
 *
 *  - §4 が無いWP(「見出し無し」と表示する)
 *  - `## 4. Scope` のような「近いが一致しない」見出しのWP(「見出し不一致」と区別する)
 *  - §4 はあるが許可パスが0件のWP
 *  - 除外台帳(tools/legacy_wp_exemptions.json)の期限切れ・理由欠落・存在しないWP ID・
 *    §4 を持つようになったWPの除外(古い除外)
 *  - `--changed` の対象WPが除外台帳にある / §4 外のファイルを変更している
 *
 * 除外台帳は、テンプレート以前の叙述調WP14件を「見出し不一致」で落とさないための
 * **期限付きの例外**である。除外は「§4 が無いこと」の言い訳にしか使えず、
 * 差分の照合には使えない(存在確認だけで、変更範囲の根拠にはならない)。
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { basename, dirname, extname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

/** 正規の見出し。これ以外の `## 4.` 見出しは「見出し不一致」として失敗させる。 */
export const EXPECTED_HEADING = '## 4. Scope / Allowed Paths';
/** 除外台帳(リポジトリ相対)。 */
export const LEDGER_PATH = 'tools/legacy_wp_exemptions.json';

/** WPノートのファイル名。索引・テンプレート等をWPとして数えない(現行の扱いを保つ)。 */
const WP_FILE = /^WP-P\d-[A-Z]+-\d{3}\.md$/;
const WP_ID = /^WP-P\d-[A-Z]+-\d{3}$/;
const ANY_STATUS = /^status: "([a-z-]+)"[ \t]*$/m;
const TARGET_STATUSES = new Set(['baseline', 'accepted']);
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** リポジトリ実体を指さない表記(現行の扱いを保つ)。 */
const NOT_A_REPO_PATH = [/^\(/, /^evidence\//];
/** 計画Vault相対と判断するパターン(現行の扱いを保つ)。 */
const PLANNING_RELATIVE = /^(\d{2}_[A-Za-z_]+\/|assets\/|MANIFEST\.md$|AGENTS\.md$)/;
/** 同じ判定の、末尾の `/` を落とした形(差分の照合で使う)。 */
const PLANNING_RELATIVE_STRIPPED =
  /^(\d{2}_[A-Za-z_]+(\/|$)|assets(\/|$)|MANIFEST\.md$|AGENTS\.md$)/;

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const EXACT_HEADING = new RegExp('^' + escapeRegExp(EXPECTED_HEADING) + '[ \\t]*$', 'm');
/** `## 4.` で始まる任意の見出し(見出し不一致の検出用)。 */
const SECTION4_HEADING = /^##\s*4(?:[.\s:．]|$)[^\n]*$/m;

function todayUtc() {
  return new Date().toISOString().slice(0, 10);
}

function walk(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? walk(join(dir, entry.name)) : [join(dir, entry.name)],
  );
}

function statusOf(text) {
  return ANY_STATUS.exec(text)?.[1] ?? 'unknown';
}

/**
 * WPノートから §4 (Allowed Paths) を取り出す。
 * 見出しが無い(`missing`)・近いが一致しない(`mismatch`)を区別して返す。
 *
 * @param {string} text
 * @returns {{ status: 'ok'|'mismatch'|'missing', heading: string|null, paths: string[] }}
 */
export function extractSection(text) {
  const exact = EXACT_HEADING.exec(text);
  if (exact) {
    const body = text.slice(exact.index + exact[0].length).split(/^## /m)[0];
    const paths = [...body.matchAll(/^-\s+`([^`]+)`/gm)].map((m) => m[1]);
    return { status: 'ok', heading: EXPECTED_HEADING, paths };
  }
  const near = SECTION4_HEADING.exec(text);
  return {
    status: near ? 'mismatch' : 'missing',
    heading: near ? near[0].trim() : null,
    paths: [],
  };
}

/** 失敗理由の文面。「見出し無し」と「見出し不一致」を混同しない。 */
function describeSection(section) {
  if (section.status === 'missing') {
    return '見出し無し(' + EXPECTED_HEADING + ' が無い)';
  }
  return '見出し不一致(見つかった見出し: 「' + section.heading + '」)';
}

function resolveGlob(pattern, repoRoot) {
  const [head, ...rest] = pattern.split('*');
  const baseDir = join(repoRoot, head);
  if (!existsSync(baseDir)) return [];
  const tail = rest.join('*').replace(/^\//, '');
  return readdirSync(baseDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => join(baseDir, entry.name, tail))
    .filter((p) => existsSync(p) || existsSync(dirname(p)));
}

/** @returns {string|null} 問題があれば理由、なければ null。現行の判定規則をそのまま使う。 */
export function validatePath(rawPath, repoRoot) {
  if (NOT_A_REPO_PATH.some((re) => re.test(rawPath))) return null;

  const path = PLANNING_RELATIVE.test(rawPath) ? 'docs/planning/' + rawPath : rawPath;

  if (path.includes('*')) {
    return resolveGlob(path, repoRoot).length > 0
      ? null
      : 'グロブに一致するディレクトリがありません';
  }

  const abs = join(repoRoot, path.replace(/\/$/, ''));
  if (existsSync(abs)) return null;

  // 未作成の成果物でもよいが、置き場所が実在の構造に根ざしていることを求める。
  // ファイル: 親ディレクトリが実在すること。ディレクトリ: 上位2セグメントが実在すること。
  const segments = path.replace(/\/$/, '').split('/');
  if (segments.length === 1) return null; // リポジトリ直下に作られる成果物
  const isFile = extname(path) !== '' && !path.endsWith('/');
  const anchor = isFile
    ? dirname(abs)
    : join(repoRoot, ...segments.slice(0, Math.min(segments.length - 1, 2)));
  if (existsSync(anchor) && statSync(anchor).isDirectory()) return null;
  return '置き場所 ' + anchor.replace(repoRoot + '/', '') + ' が存在しません';
}

/**
 * 宣言された許可パスをまとめて検査する(純粋関数。fs は repoRoot 配下だけを見る)。
 * @returns {{ ok: boolean, problems: { path: string, reason: string }[] }}
 */
export function validatePaths(paths, { repoRoot }) {
  const problems = paths.flatMap((rawPath) => {
    const reason = validatePath(rawPath, repoRoot);
    return reason ? [{ path: rawPath, reason }] : [];
  });
  return { ok: problems.length === 0, problems };
}

/**
 * 除外台帳を検証する(純粋関数)。
 * 期限切れ・理由欠落・存在しないWP・baseline/accepted でないWP・重複は失敗。
 *
 * @param {unknown} ledger
 * @param {{ today: string, wpStatuses: Record<string, string> }} input
 *   wpStatuses は**全WPノート**(draft 等も含む)の id → status。
 * @returns {{ ok: boolean, failures: string[], entries: { id: string|null, valid: boolean }[] }}
 */
export function loadExemptions(ledger, { today, wpStatuses }) {
  const failures = [];
  const entries = [];
  if (!ledger || typeof ledger !== 'object' || Array.isArray(ledger)) {
    return { ok: false, failures: ['除外台帳を読み込めません(JSONオブジェクトではない)'], entries };
  }
  if (ledger.version !== 1) {
    failures.push('除外台帳の version が 1 ではない(' + String(ledger.version) + ')');
  }
  if (!Array.isArray(ledger.exemptions)) {
    failures.push('除外台帳に exemptions 配列が無い');
    return { ok: false, failures, entries };
  }

  const seen = new Set();
  for (const entry of ledger.exemptions) {
    const id = entry && typeof entry.id === 'string' ? entry.id : null;
    const label = id ?? JSON.stringify(entry);
    const problems = [];

    if (!id || !WP_ID.test(id)) {
      problems.push('id が WP ID の形式ではない');
    }
    if (!entry || typeof entry.reason !== 'string' || entry.reason.trim() === '') {
      problems.push('reason(除外理由)が無い');
    }
    if (!entry || typeof entry.reviewBy !== 'string' || !ISO_DATE.test(entry.reviewBy)) {
      problems.push('reviewBy が YYYY-MM-DD ではない');
    } else if (entry.reviewBy <= today) {
      problems.push(
        'reviewBy ' + entry.reviewBy + ' が実行日 ' + today + ' までに来ている(未来であること)',
      );
    }
    if (id && WP_ID.test(id)) {
      if (seen.has(id)) problems.push('同じ WP ID が重複している');
      seen.add(id);
      if (!Object.hasOwn(wpStatuses, id)) {
        problems.push('存在しない WP ID');
      } else if (!TARGET_STATUSES.has(wpStatuses[id])) {
        problems.push('status が baseline/accepted ではない(' + wpStatuses[id] + ')');
      }
    }

    for (const problem of problems) failures.push(label + ': ' + problem);
    entries.push({ id, valid: problems.length === 0 });
  }
  return { ok: failures.length === 0, failures, entries };
}

/**
 * 全WPの §4 宣言を検査する(純粋関数)。fs に触れないのでテストから直接呼べる。
 *
 * @param {{
 *   wps: { id: string, text: string }[],
 *   ledger: unknown,
 *   today: string,
 *   validateDeclaredPath?: (rawPath: string) => string|null,
 * }} input
 * @returns {{ ok: boolean, failures: string[], checkedWps: number, allowedPaths: number, exemptions: number }}
 */
export function checkDeclarations({ wps, ledger, today, validateDeclaredPath = () => null }) {
  const failures = [];
  const wpStatuses = {};
  for (const wp of wps) wpStatuses[wp.id] = statusOf(wp.text);

  const exemptionResult = loadExemptions(ledger, { today, wpStatuses });
  failures.push(...exemptionResult.failures);
  // 「見出し無し」を免除できるのは**有効な**除外項目だけ。
  const validExemptIds = new Set(
    exemptionResult.entries
      .filter((entry) => entry.valid && entry.id !== null)
      .map((entry) => entry.id),
  );
  // 古い除外の検出は、有効性に関係なく台帳に載っている全 ID を対象にする。
  const ledgerIds = new Set(
    exemptionResult.entries.map((entry) => entry.id).filter((id) => id !== null),
  );

  let checkedWps = 0;
  let allowedPaths = 0;

  for (const wp of wps) {
    if (!TARGET_STATUSES.has(wpStatuses[wp.id])) continue; // draft 等は対象外(現行どおり)
    checkedWps += 1;

    const section = extractSection(wp.text);
    if (section.status !== 'ok') {
      if (!validExemptIds.has(wp.id)) failures.push(wp.id + ': ' + describeSection(section));
      continue;
    }
    if (ledgerIds.has(wp.id)) {
      failures.push(
        wp.id +
          ': §4 を持つようになったのに除外台帳に残っている(古い除外)。' +
          LEDGER_PATH +
          ' から削除する',
      );
      continue;
    }
    if (section.paths.length === 0) {
      failures.push(wp.id + ': ' + EXPECTED_HEADING + ' はあるが許可パスが0件');
      continue;
    }
    for (const rawPath of section.paths) {
      allowedPaths += 1;
      const reason = validateDeclaredPath(rawPath);
      if (reason) failures.push(wp.id + ': ' + rawPath + ' — ' + reason);
    }
  }

  return {
    ok: failures.length === 0,
    failures,
    checkedWps,
    allowedPaths,
    exemptions: validExemptIds.size,
  };
}

/** 宣言パスを、変更ファイルと比較できる形(リポジトリ相対)へ直す。 */
function normalizeAllowedPath(rawPath) {
  const trimmed = rawPath.trim();
  if (trimmed === '' || trimmed.startsWith('(')) return []; // 叙述の注記はパスではない
  const stripped = trimmed.replace(/^\.\//, '').replace(/\/+$/, '');
  if (stripped === '') return [];
  // Vault相対の宣言は docs/planning/ 配下の**1つのパス**に解決する。
  // 生の値も候補にすると、リポジトリ直下の同名パス(別物)まで許可してしまう。
  if (PLANNING_RELATIVE_STRIPPED.test(stripped)) return ['docs/planning/' + stripped];
  return [stripped];
}

/** `*` だけをワイルドカードとして扱う(`**` は未対応。現行どおり `*` のみ)。 */
function globToPattern(pattern) {
  const body = pattern
    .split('*')
    .map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    .join('[^/]*');
  return new RegExp('^' + body + '$');
}

/**
 * 変更ファイルが §4 の1項目に含まれるか。
 * ファイル指定は完全一致、ディレクトリ指定(末尾 `/` 有無を問わない)は配下も許可する。
 */
export function matchesAllowedPath(file, rawPath) {
  const target = file.replace(/^\.\//, '').replace(/\/+$/, '');
  for (const candidate of normalizeAllowedPath(rawPath)) {
    if (!candidate.includes('*')) {
      if (target === candidate || target.startsWith(candidate + '/')) return true;
      continue;
    }
    const pattern = globToPattern(candidate);
    if (pattern.test(target)) return true;
    const parts = target.split('/');
    for (let i = parts.length - 1; i > 0; i -= 1) {
      if (pattern.test(parts.slice(0, i).join('/'))) return true;
    }
  }
  return false;
}

/**
 * 変更ファイルがすべて §4 に含まれるか(純粋関数)。
 * @returns {{ ok: boolean, violations: string[], changedCount: number }}
 */
export function checkChangedFiles({ wpId, allowedPaths, changedFiles }) {
  const violations = changedFiles
    .filter((file) => !allowedPaths.some((allowed) => matchesAllowedPath(file, allowed)))
    .map((file) => wpId + ': 変更 ' + file + ' は §4 (Allowed Paths) に含まれていない');
  return { ok: violations.length === 0, violations, changedCount: changedFiles.length };
}

function readWpNotes(repoRoot) {
  const wpRoot = join(repoRoot, 'docs/planning/06_WorkPackages');
  return walk(wpRoot)
    .filter((file) => WP_FILE.test(basename(file)))
    .sort()
    .map((file) => {
      const id = basename(file, '.md');
      return { id, file, text: readFileSync(file, 'utf8') };
    });
}

function readLedger(repoRoot) {
  const file = join(repoRoot, LEDGER_PATH);
  if (!existsSync(file)) {
    return { failure: '除外台帳 ' + LEDGER_PATH + ' が無い(除外は台帳にしか書けない)' };
  }
  let ledger;
  try {
    ledger = JSON.parse(readFileSync(file, 'utf8'));
  } catch (error) {
    return { failure: '除外台帳 ' + LEDGER_PATH + ' をJSONとして読めない: ' + error.message };
  }
  const ids = new Set();
  if (Array.isArray(ledger?.exemptions)) {
    for (const entry of ledger.exemptions) {
      if (entry && typeof entry.id === 'string') ids.add(entry.id);
    }
  }
  return { ledger, ids };
}

function exemptionCountOf(ledger) {
  return Array.isArray(ledger?.exemptions) ? ledger.exemptions.length : 0;
}

function stderrOf(error) {
  const stderr = error?.stderr;
  const text = typeof stderr === 'string' ? stderr : stderr ? String(stderr) : '';
  const lines = text
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line !== '');
  // git の usage 行ではなく、原因(fatal:/error:)を出す。
  const reason = lines.find((line) => /^(fatal|error):/.test(line)) ?? lines[0];
  return reason ?? String(error?.message ?? error);
}

function runGit(args, repoRoot) {
  return execFileSync('git', args, {
    cwd: repoRoot,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  });
}

/** 差分の基準を決める。--base 省略時は git merge-base HEAD origin/HEAD。 */
export function resolveBase({ repoRoot, base = null }) {
  if (base) return base;
  let resolved;
  try {
    resolved = runGit(['merge-base', 'HEAD', 'origin/HEAD'], repoRoot).trim();
  } catch (error) {
    throw new Error(
      '基準ブランチを決められません(git merge-base HEAD origin/HEAD が失敗: ' +
        stderrOf(error) +
        ')。--base <git ref> を明示してください',
    );
  }
  if (resolved === '') {
    throw new Error(
      '基準ブランチを決められません(HEAD と origin/HEAD に共通の祖先が無い)。--base <git ref> を明示してください',
    );
  }
  return resolved;
}

/** git diff --name-only <base>...HEAD の結果(リポジトリ相対)。 */
/**
 * `git diff --name-status -z -M` の出力(NUL区切り)を、検査対象のパス一覧にする。
 *
 * **リネーム/コピーは移動元と移動先の両方**を返す。片方だけ見ると、
 * 範囲外のファイルを許可ディレクトリへ「移動」する変更が通ってしまう。
 */
export function parseNameStatus(output) {
  const tokens = output.split('\0');
  const files = [];
  for (let i = 0; i < tokens.length; ) {
    const status = tokens[i] ?? '';
    if (status === '') {
      i += 1;
      continue;
    }
    if (status.startsWith('R') || status.startsWith('C')) {
      const from = tokens[i + 1];
      const to = tokens[i + 2];
      if (from) files.push(from);
      if (to) files.push(to);
      i += 3;
    } else {
      const path = tokens[i + 1];
      if (path) files.push(path);
      i += 2;
    }
  }
  return files;
}

export function listChangedFiles({ repoRoot, base }) {
  let output;
  try {
    // **-z は必須。** 既定の出力はタブや日本語を含む名前を引用符付きで返すため、
    // パスの一致判定が崩れる(CI では範囲内の変更が範囲外と判定される)。
    output = runGit(['diff', '--name-status', '-z', '-M', base + '...HEAD'], repoRoot);
  } catch (error) {
    throw new Error('git diff --name-status -z -M ' + base + '...HEAD が失敗: ' + stderrOf(error));
  }
  return parseNameStatus(output);
}

/**
 * 宣言の検査(既定モード)。CLIの出力と終了コードを返す(fs を読む)。
 * @returns {{ exitCode: 0|1, lines: string[] }}
 */
export function runDeclarations({ repoRoot, today = todayUtc() }) {
  const ledgerRead = readLedger(repoRoot);
  if (ledgerRead.failure) return { exitCode: 1, lines: ['NG    ' + ledgerRead.failure] };

  const result = checkDeclarations({
    wps: readWpNotes(repoRoot),
    ledger: ledgerRead.ledger,
    today,
    validateDeclaredPath: (rawPath) => validatePath(rawPath, repoRoot),
  });

  const lines = [
    `checked ${result.checkedWps} baseline/accepted work packages, ${result.allowedPaths} allowed paths, ${result.exemptions} exemptions`,
  ];
  for (const failure of result.failures) lines.push('NG    ' + failure);
  if (!result.ok) {
    lines.push('Allowed Paths検査: 失敗(' + result.failures.length + '件)');
    return { exitCode: 1, lines };
  }
  lines.push('OK: すべてのAllowed Pathがリポジトリ構造と一致しています。');
  return { exitCode: 0, lines };
}

/**
 * 差分の検査(--changed)。CLIの出力と終了コードを返す(fs を読む)。
 * 変更ファイルの取得(listChanged)は遅延させる。§4 の検査で失敗するなら git を走らせない。
 *
 * @param {{
 *   repoRoot: string,
 *   wpId: string,
 *   listChanged: () => { base: string, files: string[] },
 * }} input
 * @returns {{ exitCode: 0|1, lines: string[] }}
 */
export function runChanged({ repoRoot, wpId, listChanged }) {
  const fail = (message) => ({ exitCode: 1, lines: ['NG    ' + message] });

  const note = readWpNotes(repoRoot).find((wp) => wp.id === wpId);
  if (!note) return fail('WP ' + wpId + ' のノートが docs/planning/06_WorkPackages に無い');

  const status = statusOf(note.text);
  if (!TARGET_STATUSES.has(status)) {
    return fail(
      'WP ' + wpId + ' の status は ' + status + '。baseline/accepted のWPだけを差分検査できる',
    );
  }

  const ledgerRead = readLedger(repoRoot);
  if (ledgerRead.failure) return fail(ledgerRead.failure);
  if (ledgerRead.ids.has(wpId)) {
    return fail(
      'WP ' +
        wpId +
        ' は除外台帳(' +
        LEDGER_PATH +
        ')にある。除外は宣言の存在確認だけで、差分の照合には使えない',
    );
  }

  const section = extractSection(note.text);
  if (section.status !== 'ok') return fail(wpId + ': ' + describeSection(section));
  if (section.paths.length === 0) {
    return fail(wpId + ': ' + EXPECTED_HEADING + ' はあるが許可パスが0件');
  }

  let changes;
  try {
    changes = listChanged();
  } catch (error) {
    return fail(error.message);
  }
  const changedFiles = changes.files ?? [];
  const result = checkChangedFiles({ wpId, allowedPaths: section.paths, changedFiles });

  const lines = [
    'base: ' + changes.base,
    `checked 1 work package (${wpId}), ${section.paths.length} allowed paths, ${exemptionCountOf(ledgerRead.ledger)} exemptions, ${changedFiles.length} changed files`,
  ];
  for (const file of changedFiles) lines.push('  変更  ' + file);
  for (const violation of result.violations) lines.push('NG    ' + violation);
  if (!result.ok) {
    lines.push('Allowed Paths検査(--changed): 失敗(' + result.violations.length + '件)');
    return { exitCode: 1, lines };
  }
  lines.push('OK: 変更はすべて ' + wpId + ' の §4 に含まれています。');
  return { exitCode: 0, lines };
}

export function parseArgs(argv) {
  const options = { mode: 'declarations', wpId: null, base: null, help: false, errors: [] };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--changed') {
      options.mode = 'changed';
    } else if (arg === '--help' || arg === '-h') {
      options.help = true;
    } else if (arg === '--wp') {
      options.wpId = argv[i + 1] ?? null;
      i += 1;
      if (!options.wpId) options.errors.push('--wp にWP IDが無い');
    } else if (arg === '--base') {
      options.base = argv[i + 1] ?? null;
      i += 1;
      if (!options.base) options.errors.push('--base にgit refが無い');
    } else {
      options.errors.push('不明な引数: ' + arg);
    }
  }
  if (options.mode === 'changed' && !options.wpId) {
    options.errors.push('--changed には --wp <WP ID> が必要');
  }
  return options;
}

export const USAGE = [
  '使い方:',
  '  node tools/check_allowed_paths.mjs',
  '      全WPの §4 (Allowed Paths) 宣言を検査する(既定)。',
  '  node tools/check_allowed_paths.mjs --changed --wp <WP ID> [--base <git ref>]',
  '      HEAD の変更が <WP ID> の §4 に収まっているか検査する。',
  '      --base 省略時は git merge-base HEAD origin/HEAD を使う。',
];

/**
 * CLI本体(引数の解釈と実行)。出力行と終了コードを返す。
 * @returns {{ exitCode: 0|1, lines: string[] }}
 */
export function runCli({ argv, repoRoot }) {
  const options = parseArgs(argv);
  if (options.help) return { exitCode: 0, lines: USAGE };
  if (options.errors.length > 0) {
    return { exitCode: 1, lines: [...options.errors.map((error) => 'NG    ' + error), ...USAGE] };
  }
  if (options.mode === 'declarations') return runDeclarations({ repoRoot });
  return runChanged({
    repoRoot,
    wpId: options.wpId,
    listChanged: () => {
      const base = resolveBase({ repoRoot, base: options.base });
      return { base, files: listChangedFiles({ repoRoot, base }) };
    },
  });
}

const invokedPath = process.argv[1] === undefined ? null : pathToFileURL(process.argv[1]).href;
if (invokedPath !== null && import.meta.url === invokedPath) {
  const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '..');
  let result;
  try {
    result = runCli({ argv: process.argv.slice(2), repoRoot });
  } catch (error) {
    result = { exitCode: 1, lines: ['NG    予期しない失敗: ' + (error?.stack ?? String(error))] };
  }
  for (const line of result.lines) process.stdout.write(line + '\n');
  process.exitCode = result.exitCode;
}
