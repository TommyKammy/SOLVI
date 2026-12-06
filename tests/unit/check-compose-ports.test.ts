import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { checkComposeText, hostBinding } from '../../tools/check_compose_ports.mjs';

const ROOT = new URL('../..', import.meta.url).pathname;

function fixture(lines: string[]) {
  return lines.join(String.fromCharCode(10));
}

function resultOf(lines: string[]) {
  return checkComposeText(fixture(lines));
}

describe('公開ポートの書き方(すべての形式で束縛を見る)', () => {
  const BAD_FORMS: Array<[string, string[]]> = [
    ['ブロック(標準の深さ)', ['services:', '  pg:', '    ports:', '      - "5433:5432"']],
    ['インデントなしの並び', ['services:', '  pg:', '    ports:', '    - "5433:5432"']],
    ['フロー形式', ['services:', '  pg:', '    ports: ["5433:5432"]']],
    ['引用符付きのキー', ['services:', '  pg:', "    'ports':", '      - "5433:5432"']],
    [
      '見出しの末尾コメント',
      ['services:', '  pg: # PostgreSQL', '    ports:', '      - "5433:5432"'],
    ],
    ['見出しのアンカー', ['services:', '  pg: &pg', '    ports:', '      - "5433:5432"']],
    [
      '値が次の行に来る並び',
      ['services:', '  pg:', '    ports:', '      -', '        "5433:5432"'],
    ],
  ];

  it.each(BAD_FORMS)('%s でも束縛を検査する', (_name, lines) => {
    const result = resultOf(lines);
    expect(result.ok).toBe(false);
    expect(result.violations).toHaveLength(1);
    expect(result.violations[0].service).toContain('pg');
  });

  it.each(BAD_FORMS)('%s + ループバックなら通す', (_name, lines) => {
    const loopback = lines.map((line) => line.replace('5433:5432', '127.0.0.1:5433:5432'));
    const result = resultOf(loopback);
    expect(result.ok).toBe(true);
    expect(result.total).toBe(1);
  });
});

describe('対象外・解釈できないもの', () => {
  it('expose は公開ではないので対象外', () => {
    const result = resultOf(['services:', '  executor:', '    expose:', '      - "3003"']);
    expect(result.ok).toBe(true);
    expect(result.total).toBe(0);
  });

  it('ロング形式で host_ip が無ければ違反にする', () => {
    const result = resultOf([
      'services:',
      '  pg:',
      '    ports:',
      '      - target: 5432',
      '        published: 5433',
    ]);
    expect(result.ok).toBe(false);
    expect(result.violations[0].unparsed).toBeDefined();
  });

  it('ロング形式でも host_ip が 127.0.0.1 なら通す', () => {
    const result = resultOf([
      'services:',
      '  pg:',
      '    ports:',
      '      - target: 5432',
      '        published: 5433',
      '        host_ip: "127.0.0.1"',
    ]);
    expect(result.ok).toBe(true);
  });

  it('マージキー(<<)で継承した ports も検査する', () => {
    const result = resultOf([
      'x-pg: &pg',
      '  ports: ["5433:5432"]',
      'services:',
      '  postgres:',
      '    <<: *pg',
    ]);
    expect(result.ok).toBe(false);
    expect(result.violations).toHaveLength(1);
    expect(result.violations[0].service).toBe('postgres');
  });

  it('マージキーで継承してもループバックなら通す', () => {
    const result = resultOf([
      'x-pg: &pg',
      '  ports: ["127.0.0.1:5433:5432"]',
      'services:',
      '  postgres:',
      '    <<: *pg',
    ]);
    expect(result.ok).toBe(true);
  });

  it('別ファイルの service を継承(extends)していれば通さない', () => {
    const result = resultOf([
      'services:',
      '  postgres:',
      '    extends: { file: db.yml, service: postgres }',
      '  api:',
      '    ports:',
      '      - "127.0.0.1:3001:3001"',
    ]);
    expect(result.ok).toBe(false);
    expect(result.violations[0]).toMatchObject({ service: 'postgres' });
  });

  it('トップレベルの include があれば通さない', () => {
    const result = resultOf([
      'include:',
      '  - db.yml',
      'services:',
      '  api:',
      '    ports:',
      '      - "127.0.0.1:3001:3001"',
    ]);
    expect(result.ok).toBe(false);
    expect(result.violations[0].service).toBe('(include)');
  });

  it('YAML として壊れていれば通さない', () => {
    const result = checkComposeText('services: [unclosed');
    expect(result.ok).toBe(false);
    expect(result.parseError).toBeDefined();
  });
});

describe('hostBinding', () => {
  it('ループバックを返す', () => {
    expect(hostBinding('127.0.0.1:9100:8333')).toBe('127.0.0.1');
  });

  it('変数展開を含むホストポート指定では null を返す(0.0.0.0 扱い)', () => {
    expect(hostBinding('${POSTGRES_PORT:-5433}:5432')).toBeNull();
  });

  it('変数展開の後ろでもループバックを認識する', () => {
    expect(hostBinding('127.0.0.1:${S3_PORT:-9100}:8333')).toBe('127.0.0.1');
  });
});

describe('実際の docker-compose.yml', () => {
  it('公開ポートはすべて 127.0.0.1 に束縛されている(ADR-0032)', () => {
    const yaml = readFileSync(join(ROOT, 'docker-compose.yml'), 'utf8');
    const result = checkComposeText(yaml);
    expect(result.parseError).toBeUndefined();
    expect(result.violations).toEqual([]);
    expect(result.total).toBeGreaterThan(0);
  });
});
