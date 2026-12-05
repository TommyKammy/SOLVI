import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  assertStaticInputs,
  executeSearchStatic,
  parseSearchStaticArgs,
} from '../../tools/performance/run-search-static.mjs';
import {
  executeSearchStatic,
  parseSearchStaticArgs,
} from '../../tools/performance/run-search-static.mjs';

/** 検査で作った一時ディレクトリ。 */
const surfaces: string[] = [];
afterEach(() => {
  for (const dir of surfaces.splice(0)) rmSync(dir, { recursive: true, force: true });
});

// 承認入力と corpus は**単位検査のための合成データ**である。production の承認
// (`evidence/WP-P2-PERF-053/20261006-approval/`)は失われており、現行コミット基準での
// 再作成は WP-P2-PERF-060 の残作業である(§13)。ここでは CLI のロジックだけを固定する。
const corpusBytes = Buffer.from(
  JSON.stringify({ documents: ['unit-document'], keywords: ['unit-keyword'], additionalPairs: [] }),
);
const corpusSha256 = createHash('sha256').update(corpusBytes).digest('hex');
const corpus = async () => corpusBytes;
const approval = () => ({
  sourceArtifacts: 12,
  priorEvidenceFiles: 991,
  priorEvidenceUnchanged: true,
  approvalInputsUnchanged: true,
});
const complete = {
  completed: true,
  equivalent: true,
  protocolCompleted: true,
  catalogComplete: true,
  indexProofComplete: true,
  authorizationAdoption: false,
  adoptionEstablished: false,
};
const definition = { recipe: 'unit', privateRows: ['private-fixture-marker'] };
const definitionSha256 = createHash('sha256').update(JSON.stringify(definition)).digest('hex');
function dependencies(result: Record<string, unknown> = complete) {
  const saved: string[] = [];
  const cleanup = vi.fn(async () => ({ success: true }));
  const runtime = {
    meta: { password: 'private-runtime-marker', seed: [{ body: 'private-ticket-marker' }] },
    prepareStaticFixture: vi.fn(async () => ({ definitionSha256 })),
    withStaticReadOnly: vi.fn(),
    buildTicketListQuery: vi.fn(),
    cleanup,
  };
  return {
    saved,
    cleanup,
    runtime,
    prepareOutput: vi.fn(async () => '/tmp/solvi-static-unit'),
    // 既定では承認の検証を合成データへ差し替える(下の3件だけが実物の検証を使う)。
    assertInputs: approval,
    corpusSha256,
    readCorpus: corpus,
    fixtureDefinition: () => definition,
    createRuntime: vi.fn(async () => runtime),
    analyzeSearchStatic: vi.fn(async () => result),
    writeReport: vi.fn(async (_path: string, bytes: string) => {
      saved.push(bytes);
    }),
    onProgress: vi.fn(),
    quiet: true,
  };
}

describe('承認入力の検証 (assertStaticInputs)', () => {
  const sha = (value: string | Buffer) => createHash('sha256').update(value).digest('hex');

  /** 承認入力の最小ツリーを作る(検査専用。実在の承認ではない)。 */
  function approvalTree() {
    const dir = mkdtempSync(join(tmpdir(), 'solvi-approval-'));
    surfaces.push(dir);
    const sources = Array.from({ length: 12 }, (_, index) => 'src/file-' + index + '.txt');
    mkdirSync(join(dir, 'src'), { recursive: true });
    for (const path of sources) writeFileSync(join(dir, path), 'source ' + path);
    const manifest = {
      sourceArtifacts: sources.map((path) => ({
        path,
        sha256: sha(readFileSync(join(dir, path))),
      })),
    };
    writeFileSync(join(dir, 'sources.json'), JSON.stringify(manifest));
    mkdirSync(join(dir, 'docs'), { recursive: true });
    writeFileSync(join(dir, 'docs/AGENTS.md'), 'rules');
    mkdirSync(join(dir, 'evidence/WP-P2-PERF-053'), { recursive: true });
    writeFileSync(join(dir, 'evidence/WP-P2-PERF-053/ignored.txt'), 'ignored');
    writeFileSync(join(dir, 'evidence/prior.txt'), 'prior');
    mkdirSync(join(dir, 'approval'), { recursive: true });
    const prior = [['evidence/prior.txt', sha(readFileSync(join(dir, 'evidence/prior.txt')))]];
    const input = {
      sourceManifest: {
        path: 'sources.json',
        sha256: sha(readFileSync(join(dir, 'sources.json'))),
      },
      rules: { path: 'docs/AGENTS.md', sha256: sha(readFileSync(join(dir, 'docs/AGENTS.md'))) },
      priorEvidence: { regularFiles: prior.length, sha256: sha(JSON.stringify(prior)) },
    };
    writeFileSync(join(dir, 'approval/inputs.json'), JSON.stringify(input));
    return {
      dir,
      input,
      approval: {
        inputsPath: 'approval/inputs.json',
        inputsSha256: sha(readFileSync(join(dir, 'approval/inputs.json'))),
        excludedEvidencePaths: ['evidence/WP-P2-PERF-053'],
      },
    };
  }

  it('**承認どおりなら通り、件数を返す**', () => {
    const { dir, approval } = approvalTree();
    expect(assertStaticInputs({ rootDir: dir, approval })).toEqual({
      sourceArtifacts: 12,
      priorEvidenceFiles: 1,
      priorEvidenceUnchanged: true,
      approvalInputsUnchanged: true,
    });
  });

  it.each([
    [
      '承認入力そのもの',
      (tree: ReturnType<typeof approvalTree>) =>
        writeFileSync(join(tree.dir, 'approval/inputs.json'), JSON.stringify(tree.input) + ' '),
    ],
    [
      'rules のバイト列',
      (tree: ReturnType<typeof approvalTree>) =>
        writeFileSync(join(tree.dir, 'docs/AGENTS.md'), 'changed'),
    ],
    [
      'source のバイト列',
      (tree: ReturnType<typeof approvalTree>) =>
        writeFileSync(join(tree.dir, 'src/file-0.txt'), 'changed'),
    ],
    [
      'evidence の在庫',
      (tree: ReturnType<typeof approvalTree>) =>
        writeFileSync(join(tree.dir, 'evidence/later.txt'), 'later'),
    ],
  ])('%s が変われば拒否する', (_label, mutate) => {
    const tree = approvalTree();
    mutate(tree);
    expect(() => assertStaticInputs({ rootDir: tree.dir, approval: tree.approval })).toThrow(
      'STATIC_SOURCE_MISMATCH',
    );
  });

  it('**除外した承認ディレクトリの変更では落ちない**(自分の追加で承認が壊れない)', () => {
    const { dir, approval } = approvalTree();
    writeFileSync(join(dir, 'evidence/WP-P2-PERF-053/ignored.txt'), 'changed');
    expect(assertStaticInputs({ rootDir: dir, approval })).toMatchObject({ sourceArtifacts: 12 });
  });

  it('source が12件でなければ拒否する', () => {
    const { dir, approval, input } = approvalTree();
    const manifest = {
      sourceArtifacts: JSON.parse(
        readFileSync(join(dir, 'sources.json'), 'utf8'),
      ).sourceArtifacts.slice(1),
    };
    writeFileSync(join(dir, 'sources.json'), JSON.stringify(manifest));
    const nextInput = {
      ...input,
      sourceManifest: {
        path: 'sources.json',
        sha256: sha(readFileSync(join(dir, 'sources.json'))),
      },
    };
    writeFileSync(join(dir, 'approval/inputs.json'), JSON.stringify(nextInput));
    const nextApproval = {
      ...approval,
      inputsSha256: sha(readFileSync(join(dir, 'approval/inputs.json'))),
    };
    expect(() => assertStaticInputs({ rootDir: dir, approval: nextApproval })).toThrow(
      'STATIC_SOURCE_MISMATCH',
    );
  });
});

describe('WP053 bounded CLI', () => {
  it('refuses target URLs, profiles, budgets, duplicate/missing values before resource creation', async () => {
    for (const args of [
      ['--url', 'postgres://private'],
      ['--profile', 'growth'],
      ['--budget', '1'],
      ['--output'],
      ['--output', 'one', '--output', 'two'],
      ['--help', '--exercise-cleanup'],
    ])
      expect(() => parseSearchStaticArgs(args)).toThrow();
    const deps = dependencies();
    await expect(executeSearchStatic({ output: '' }, deps)).rejects.toThrow('OUTPUT_INVALID');
    expect(deps.createRuntime).not.toHaveBeenCalled();
    expect(parseSearchStaticArgs([])).toEqual({});
    expect(parseSearchStaticArgs(['--exercise-cleanup'])).toEqual({ 'exercise-cleanup': true });
  });
  it('refuses changed corpus bytes before DB creation and persists a safe failure', async () => {
    const deps = {
      ...dependencies(),
      readCorpus: async () => Buffer.from('private-corpus-marker'),
    };
    const report = await executeSearchStatic({}, deps);
    expect(report.success).toBe(false);
    expect(report.failureCode).toBe('STATIC_CORPUS_MISMATCH');
    expect(deps.createRuntime).not.toHaveBeenCalled();
    expect(deps.saved.join('')).not.toContain('private-corpus-marker');
  });
  it('requires index/catalog proof, leaves adoption false, and closes resources before publishing', async () => {
    for (const result of [
      complete,
      { ...complete, indexProofComplete: false },
      { ...complete, catalogComplete: false },
      { ...complete, authorizationAdoption: true },
    ]) {
      const deps = dependencies(result);
      const report = await executeSearchStatic({}, deps);
      expect(report.success).toBe(result === complete);
      expect(report.adoptionEstablished).toBe(false);
      expect(deps.cleanup).toHaveBeenCalledOnce();
      expect(deps.cleanup.mock.invocationCallOrder[0]).toBeLessThan(
        deps.writeReport.mock.invocationCallOrder.at(-1)!,
      );
      expect(deps.saved.join('')).not.toMatch(
        /private-runtime-marker|private-ticket-marker|private-fixture-marker/,
      );
    }
  });
  it('cleans a deliberate failure after preparing the owned frozen fixture', async () => {
    const deps = dependencies();
    const report = await executeSearchStatic({ 'exercise-cleanup': true }, deps);
    expect(report.failureCode).toBe('EXPECTED_CLEANUP_EXERCISE');
    expect(report.cleanup?.success).toBe(true);
    expect(deps.runtime.prepareStaticFixture).toHaveBeenCalledOnce();
    expect(deps.analyzeSearchStatic).not.toHaveBeenCalled();
    expect(deps.cleanup).toHaveBeenCalledOnce();
  });
  it('binds private fixture bytes before DB creation and rejects changed preparation', async () => {
    const deps = dependencies();
    deps.runtime.prepareStaticFixture.mockResolvedValueOnce({ definitionSha256: '0'.repeat(64) });
    const report = await executeSearchStatic({}, deps);
    expect(deps.writeReport.mock.invocationCallOrder[0]).toBeLessThan(
      deps.createRuntime.mock.invocationCallOrder[0],
    );
    expect(report.failureCode).toBe('STATIC_DEFINITION_MISMATCH');
    expect(deps.analyzeSearchStatic).not.toHaveBeenCalled();
    expect(deps.cleanup).toHaveBeenCalledOnce();
    expect(deps.saved.join('')).not.toContain('private-fixture-marker');
  });
  it('refuses an API start stage in the database-only factory', async () => {
    const deps = {
      ...dependencies(),
      createRuntime: vi.fn(async (options: { onProgress: (stage: string) => void }) => {
        options.onProgress('start-api');
        throw new Error('unreachable');
      }),
    };
    const report = await executeSearchStatic({}, deps);
    expect(report.failureCode).toBe('STATIC_API_START_FORBIDDEN');
    expect(deps.analyzeSearchStatic).not.toHaveBeenCalled();
  });
  it('persists only a fixed code after an unexpected child error and still closes DB', async () => {
    const deps = {
      ...dependencies(),
      analyzeSearchStatic: vi.fn(async () => {
        throw new Error('private-error-marker');
      }),
    };
    const report = await executeSearchStatic({}, deps);
    expect(report.failureCode).toBe('STATIC_PROOF_FAILED');
    expect(deps.saved.join('')).not.toContain('private-error-marker');
    expect(deps.cleanup).toHaveBeenCalledOnce();
  });
  it('SIGTERM interrupts proof and cannot become a successful report', async () => {
    const deps = {
      ...dependencies(),
      analyzeSearchStatic: vi.fn(async () => {
        process.emit('SIGTERM');
        return complete;
      }),
    };
    const before = process.listenerCount('SIGTERM');
    const report = await executeSearchStatic({}, deps);
    expect(report.success).toBe(false);
    expect(report.interrupted).toBe(true);
    expect(report.failureCode).toBe('STATIC_INTERRUPTED');
    expect(deps.cleanup).toHaveBeenCalledOnce();
    expect(process.listenerCount('SIGTERM')).toBe(before);
  });
  it('preserves Next.js dynamic route source hashes but rejects parent/absolute paths', async () => {
    const route = 'apps/web/src/app/ops/[id]/page.tsx';
    for (const path of [route, 'apps/web/../private', '/private/absolute']) {
      const deps = dependencies();
      const files = [{ path, sha256: 'a'.repeat(64) }];
      Object.assign(deps.runtime.meta, {
        sourceFiles: files,
        sourceManifestSha256: createHash('sha256').update(JSON.stringify(files)).digest('hex'),
      });
      await executeSearchStatic({}, deps);
      const report = JSON.parse(deps.saved.at(-1)!);
      expect(report.runtime.sourceInventoryVerified === true).toBe(path === route);
      if (path === route) expect(report.runtime.sourceFiles).toEqual(files);
      else expect(report.runtime.sourceFiles).toBeUndefined();
    }
  });
});
