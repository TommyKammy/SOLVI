import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import {
  checkChangedFiles,
  checkDeclarations,
  extractSection,
  loadExemptions,
  matchesAllowedPath,
  parseNameStatus,
  runChanged,
  runDeclarations,
  validatePaths,
} from '../../tools/check_allowed_paths.mjs';

/**
 * WP-P1-CI-027 §7 の6ケースを固定する。
 * fixture は os.tmpdir() に作り、テスト終了時に消す(リポジトリ内に置かない)。
 * 失敗条件は export した純粋関数を直接呼んで確かめる。
 */

const TODAY = '2026-12-05';
const FUTURE = '2027-03-31';
const WPHEAD = '## 4. Scope / Allowed Paths';

function exemption(id: string, overrides: Record<string, unknown> = {}) {
  return { id, reason: 'テスト用の除外理由', reviewBy: FUTURE, ...overrides };
}

function ledgerOf(...exemptions: Record<string, unknown>[]) {
  return { version: 1, exemptions };
}

/** WPノート本文。section が null なら §4 を持たない(見出し無し)。 */
function note(status: string, section: string | null): string {
  const body = section ?? '## 5. Out of Scope\n\n- なし';
  return [
    '---',
    'status: "' + status + '"',
    '---',
    '',
    '# テスト用WP',
    '',
    '## 3. Dependencies',
    '',
    '- なし',
    '',
    body,
    '',
  ].join('\n');
}

function sectionOf(paths: string[], heading = WPHEAD): string {
  return [heading, '', ...paths.map((p) => `- \`${p}\``), ''].join('\n');
}

function wp(id: string, text: string) {
  return { id, text };
}

const tmpDirs: string[] = [];

afterAll(() => {
  for (const dir of tmpDirs) rmSync(dir, { recursive: true, force: true });
});

/** os.tmpdir() に最小の「リポジトリ」を作る。 */
function makeRepo(
  input: { notes?: { id: string; text: string }[]; ledger?: unknown } = {},
): string {
  const root = mkdtempSync(join(tmpdir(), 'solvi-allowed-paths-'));
  tmpDirs.push(root);
  const wpRoot = join(root, 'docs/planning/06_WorkPackages');
  mkdirSync(wpRoot, { recursive: true });
  for (const item of input.notes ?? []) {
    writeFileSync(join(wpRoot, item.id + '.md'), item.text);
  }
  mkdirSync(join(root, 'tools'), { recursive: true });
  writeFileSync(
    join(root, 'tools/legacy_wp_exemptions.json'),
    JSON.stringify(input.ledger ?? ledgerOf(), null, 2),
  );
  return root;
}

describe('extractSection', () => {
  it('正規の見出しから許可パスを取り出す', () => {
    const result = extractSection(note('baseline', sectionOf(['tools/a.mjs', 'docs/planning/'])));
    expect(result.status).toBe('ok');
    expect(result.paths).toEqual(['tools/a.mjs', 'docs/planning/']);
  });

  it('§4 が無ければ missing', () => {
    expect(extractSection(note('baseline', null)).status).toBe('missing');
  });

  it('近いが一致しない見出しは mismatch(見出し無しと区別する)', () => {
    const result = extractSection(note('baseline', sectionOf(['tools/a.mjs'], '## 4. Scope')));
    expect(result.status).toBe('mismatch');
    expect(result.heading).toBe('## 4. Scope');
  });
});

describe('checkDeclarations', () => {
  it('1. §4 が無いWPは失敗し、WP ID と「見出し無し」を出す', () => {
    const result = checkDeclarations({
      wps: [wp('WP-P1-TST-001', note('baseline', null))],
      ledger: ledgerOf(),
      today: TODAY,
    });
    expect(result.ok).toBe(false);
    const failures = result.failures.join('\n');
    expect(failures).toContain('WP-P1-TST-001');
    expect(failures).toContain('見出し無し');
  });

  it('2. 見出しが「## 4. Scope」のWPは「見出し不一致」で失敗する', () => {
    const result = checkDeclarations({
      wps: [wp('WP-P1-TST-002', note('baseline', sectionOf(['tools/a.mjs'], '## 4. Scope')))],
      ledger: ledgerOf(),
      today: TODAY,
    });
    expect(result.ok).toBe(false);
    const failures = result.failures.join('\n');
    expect(failures).toContain('見出し不一致');
    expect(failures).not.toContain('見出し無し');
  });

  it('3. §4 はあるが許可パスが0件のWPは失敗する', () => {
    const result = checkDeclarations({
      wps: [wp('WP-P1-TST-003', note('baseline', '## 4. Scope / Allowed Paths\n\n- なし'))],
      ledger: ledgerOf(),
      today: TODAY,
    });
    expect(result.ok).toBe(false);
    expect(result.failures.join('\n')).toContain('0件');
  });

  it('4. 有効な除外があれば §4 を持たないWPでも成功し、除外件数を数える', () => {
    const result = checkDeclarations({
      wps: [wp('WP-P1-TST-004', note('baseline', null))],
      ledger: ledgerOf(exemption('WP-P1-TST-004')),
      today: TODAY,
    });
    expect(result).toEqual(
      expect.objectContaining({ ok: true, checkedWps: 1, allowedPaths: 0, exemptions: 1 }),
    );
  });

  it('draft のWPは対象にしない(現行の意味を変えない)', () => {
    const result = checkDeclarations({
      wps: [wp('WP-P1-TST-006', note('draft', null))],
      ledger: ledgerOf(),
      today: TODAY,
    });
    expect(result).toEqual(expect.objectContaining({ ok: true, checkedWps: 0 }));
  });
});

describe('loadExemptions', () => {
  it('5a. 期限切れ(reviewBy が過去)の除外は失敗する', () => {
    const result = loadExemptions(
      ledgerOf(exemption('WP-P1-TST-005', { reviewBy: '2026-12-04' })),
      {
        today: TODAY,
        wpStatuses: { 'WP-P1-TST-005': 'baseline' },
      },
    );
    expect(result.ok).toBe(false);
    expect(result.failures.join('\n')).toContain('reviewBy');
  });

  it('5a. reviewBy が実行日当日でも期限切れとして失敗する(fail closed)', () => {
    const result = loadExemptions(ledgerOf(exemption('WP-P1-TST-005', { reviewBy: TODAY })), {
      today: TODAY,
      wpStatuses: { 'WP-P1-TST-005': 'baseline' },
    });
    expect(result.ok).toBe(false);
  });

  it('5a. reason が無い除外は失敗する', () => {
    const result = loadExemptions(ledgerOf(exemption('WP-P1-TST-007', { reason: '' })), {
      today: TODAY,
      wpStatuses: { 'WP-P1-TST-007': 'baseline' },
    });
    expect(result.ok).toBe(false);
    expect(result.failures.join('\n')).toContain('reason');
  });

  it('5b. 存在しないWP ID の除外は失敗する', () => {
    const result = loadExemptions(ledgerOf(exemption('WP-P1-TST-999')), {
      today: TODAY,
      wpStatuses: {},
    });
    expect(result.ok).toBe(false);
    expect(result.failures.join('\n')).toContain('存在しない');
  });

  it('5c. §4 を持つようになったWPの除外は失敗する(古い除外)', () => {
    const result = checkDeclarations({
      wps: [wp('WP-P1-TST-008', note('baseline', sectionOf(['tools/a.mjs'])))],
      ledger: ledgerOf(exemption('WP-P1-TST-008')),
      today: TODAY,
    });
    expect(result.ok).toBe(false);
    expect(result.failures.join('\n')).toContain('古い除外');
  });

  it('5. 台帳の形式が壊れていたら失敗する(fail closed)', () => {
    const result = loadExemptions({ version: 2 }, { today: TODAY, wpStatuses: {} });
    expect(result.ok).toBe(false);
    expect(result.failures.length).toBeGreaterThan(0);
  });
});

describe('checkChangedFiles', () => {
  const allowedPaths = [
    'tools/check_allowed_paths.mjs',
    'tools/legacy_wp_exemptions.json',
    'tests/unit/check-allowed-paths.test.ts',
    'docs/planning/06_WorkPackages/P1_Foundation/',
  ];

  it('6. §4 内の変更だけなら成功し、差分0件でも成功する', () => {
    expect(
      checkChangedFiles({
        wpId: 'WP-P1-CI-027',
        allowedPaths,
        changedFiles: [
          'tools/check_allowed_paths.mjs',
          'docs/planning/06_WorkPackages/P1_Foundation/WP-P1-CI-027.md',
        ],
      }),
    ).toEqual({ ok: true, violations: [], changedCount: 2 });
    expect(checkChangedFiles({ wpId: 'WP-P1-CI-027', allowedPaths, changedFiles: [] }).ok).toBe(
      true,
    );
  });

  it('6. §4 外の変更は失敗し、ファイルと WP を出す', () => {
    const result = checkChangedFiles({
      wpId: 'WP-P1-CI-027',
      allowedPaths,
      changedFiles: ['tools/check_allowed_paths.mjs', 'services/api/src/server.ts'],
    });
    expect(result.ok).toBe(false);
    expect(result.violations).toHaveLength(1);
    expect(result.violations[0]).toContain('services/api/src/server.ts');
    expect(result.violations[0]).toContain('WP-P1-CI-027');
  });

  it('ディレクトリ指定は配下を許可し、類似名は許可しない', () => {
    expect(
      matchesAllowedPath(
        'docs/planning/06_WorkPackages/P1_Foundation/x.md',
        'docs/planning/06_WorkPackages/P1_Foundation/',
      ),
    ).toBe(true);
    expect(
      matchesAllowedPath('tools/check_allowed_paths.mjs.bak', 'tools/check_allowed_paths.mjs'),
    ).toBe(false);
    expect(
      matchesAllowedPath(
        'services/api/src/observability/trace.ts',
        'services/*/src/observability/',
      ),
    ).toBe(true);
    expect(matchesAllowedPath('docs/planning/07_ADR/ADR-0001.md', '07_ADR/')).toBe(true);
  });
});

describe('runDeclarations / runChanged(CLI相当)', () => {
  it('正常なWPだけなら exit 0 で、WP件数・パス件数・除外件数を出力する', () => {
    const text = note('baseline', sectionOf(['docs/planning/06_WorkPackages/WP-P1-TST-010.md']));
    const repoRoot = makeRepo({ notes: [wp('WP-P1-TST-010', text)] });
    const result = runDeclarations({ repoRoot, today: TODAY });
    expect(result.exitCode).toBe(0);
    expect(result.lines[0]).toBe(
      'checked 1 baseline/accepted work packages, 1 allowed paths, 0 exemptions',
    );
  });

  it('§4 を持たない新規WPを追加すると exit 1 になり、WP ID が出力される(§7)', () => {
    const repoRoot = makeRepo({ notes: [wp('WP-P1-TST-011', note('baseline', null))] });
    const result = runDeclarations({ repoRoot, today: TODAY });
    expect(result.exitCode).toBe(1);
    expect(result.lines.join('\n')).toContain('WP-P1-TST-011');
    expect(result.lines.join('\n')).toContain('見出し無し');
  });

  it('除外台帳の reviewBy を過去日にすると exit 1 になる(§7)', () => {
    const repoRoot = makeRepo({
      notes: [wp('WP-P1-TST-014', note('baseline', null))],
      ledger: ledgerOf(exemption('WP-P1-TST-014', { reviewBy: '2026-12-04' })),
    });
    const result = runDeclarations({ repoRoot, today: TODAY });
    expect(result.exitCode).toBe(1);
    expect(result.lines.join('\n')).toContain('reviewBy');
  });

  it('--changed は §4 内の変更で exit 0、§4 外の変更で exit 1', () => {
    const repoRoot = makeRepo({
      notes: [
        wp('WP-P1-TST-012', note('baseline', sectionOf(['tools/a.mjs']))),
        // 除外台帳の件数が出力に載ることを確かめるための、無関係な除外WP
        wp('WP-P1-TST-016', note('baseline', null)),
      ],
      ledger: ledgerOf(exemption('WP-P1-TST-016')),
    });
    const ok = runChanged({
      repoRoot,
      wpId: 'WP-P1-TST-012',
      listChanged: () => ({ base: 'base123', files: ['tools/a.mjs'] }),
    });
    expect(ok.exitCode).toBe(0);
    expect(ok.lines.join('\n')).toContain('1 exemptions');

    const ng = runChanged({
      repoRoot,
      wpId: 'WP-P1-TST-012',
      listChanged: () => ({ base: 'base123', files: ['services/api/src/server.ts'] }),
    });
    expect(ng.exitCode).toBe(1);
    expect(ng.lines.join('\n')).toContain('services/api/src/server.ts');
    expect(ng.lines.join('\n')).toContain('WP-P1-TST-012');
  });

  it('--changed の対象が除外WPなら失敗する', () => {
    const repoRoot = makeRepo({
      notes: [wp('WP-P1-TST-013', note('baseline', sectionOf(['tools/a.mjs'])))],
      ledger: ledgerOf(exemption('WP-P1-TST-013')),
    });
    const result = runChanged({
      repoRoot,
      wpId: 'WP-P1-TST-013',
      listChanged: () => ({ base: 'base123', files: [] }),
    });
    expect(result.exitCode).toBe(1);
    expect(result.lines.join('\n')).toContain('除外台帳');
  });

  it('除外台帳が無ければ通さない(fail closed)', () => {
    const repoRoot = makeRepo({
      notes: [wp('WP-P1-TST-015', note('baseline', sectionOf(['a.md'])))],
    });
    rmSync(join(repoRoot, 'tools/legacy_wp_exemptions.json'));
    const result = runDeclarations({ repoRoot, today: TODAY });
    expect(result.exitCode).toBe(1);
    expect(result.lines.join('\n')).toContain('除外台帳');
  });
});

describe('validatePaths', () => {
  it('置き場所が実在しないパスを検出する', () => {
    const repoRoot = makeRepo();
    mkdirSync(join(repoRoot, 'services/api/src'), { recursive: true });
    mkdirSync(join(repoRoot, 'docs/planning/04_Development'), { recursive: true });
    expect(validatePaths(['services/api/src/modules/new/'], { repoRoot }).ok).toBe(true);
    expect(validatePaths(['04_Development/04.22_Gate_Definitions.md'], { repoRoot }).ok).toBe(true);

    const result = validatePaths(['missing-root/feature/file.ts'], { repoRoot });
    expect(result.ok).toBe(false);
    expect(result.problems).toHaveLength(1);
    expect(result.problems[0].reason).toContain('存在しません');
  });
});

describe('レビュー指摘 (PR #33)', () => {
  it('Vault相対の宣言は docs/planning/ の1パスにだけ解決する', () => {
    const declared = '06_WorkPackages/P1_Foundation/WP-P1-CI-027.md';
    expect(matchesAllowedPath('docs/planning/' + declared, declared)).toBe(true);
    // リポジトリ直下の同名パス(別物)を許可してはいけない。
    expect(matchesAllowedPath(declared, declared)).toBe(false);
  });

  it('リネームは移動元と移動先の両方を返し、引用符付きの名前もそのまま扱う', () => {
    // git の既定出力は日本語やタブを含む名前を引用するため -z(NUL区切り)を使う。
    const output = [
      'R100',
      'secret/outside.ts',
      'docs/planning/06_WorkPackages/x.md',
      'M',
      'tools/日本語 ファイル.md',
      'A',
      'new.md',
      'D',
      'gone.md',
      '',
    ].join('\0');
    expect(parseNameStatus(output)).toEqual([
      'secret/outside.ts',
      'docs/planning/06_WorkPackages/x.md',
      'tools/日本語 ファイル.md',
      'new.md',
      'gone.md',
    ]);
  });

  it('移動元が範囲外なら失敗する(移動先だけでは通さない)', () => {
    const files = parseNameStatus('R100\0secret/outside.ts\0docs/planning/06_WorkPackages/x.md\0');
    const result = checkChangedFiles({
      wpId: 'WP-P1-CI-027',
      allowedPaths: ['docs/planning/06_WorkPackages/'],
      changedFiles: files,
    });
    expect(result.ok).toBe(false);
    expect(result.violations[0]).toContain('secret/outside.ts');
  });
});
