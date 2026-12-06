import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  collectPublishedPorts,
  evaluatePorts,
  hostBinding,
} from '../../tools/check_compose_ports.mjs';

const ROOT = new URL('../..', import.meta.url).pathname;

function fixture(lines: string[]) {
  return lines.join(String.fromCharCode(10));
}

describe('collectPublishedPorts', () => {
  it('services の ports だけを集め、expose は対象外にする', () => {
    const yaml = fixture([
      'services:',
      '  postgres:',
      '    image: postgres',
      '    ports:',
      "      - '127.0.0.1:5433:5432'",
      '  executor:',
      '    expose:',
      "      - '3003'",
      '  api:',
      '    ports:',
      '      - "127.0.0.1:3001:3001"',
      '      - 127.0.0.1:3002:3002',
    ]);
    const ports = collectPublishedPorts(yaml);
    expect(ports.map((p) => p.service)).toEqual(['postgres', 'api', 'api']);
    expect(ports.map((p) => p.entry)).toEqual([
      '127.0.0.1:5433:5432',
      '127.0.0.1:3001:3001',
      '127.0.0.1:3002:3002',
    ]);
  });

  it('キーに末尾コメントが付いていてもブロック形式を読む', () => {
    const yaml = fixture([
      'services:',
      '  pg:',
      '    ports: # PostgreSQL',
      "      - '127.0.0.1:5433:5432'",
    ]);
    const ports = collectPublishedPorts(yaml);
    expect(ports).toHaveLength(1);
    expect(ports[0].entry).toBe('127.0.0.1:5433:5432');
  });

  it('フロー形式([...])の宣言も読む', () => {
    const yaml = fixture([
      'services:',
      '  pg:',
      '    ports: ["127.0.0.1:5433:5432", "127.0.0.1:5434:5434"]',
    ]);
    const ports = collectPublishedPorts(yaml);
    expect(ports.map((p) => p.entry)).toEqual(['127.0.0.1:5433:5432', '127.0.0.1:5434:5434']);
  });

  it('サービス見出しに末尾コメントが付いていても読む', () => {
    const yaml = fixture([
      'services:',
      '  postgres: # PostgreSQL',
      '    ports:',
      "      - '127.0.0.1:5433:5432'",
    ]);
    const ports = collectPublishedPorts(yaml);
    expect(ports).toHaveLength(1);
    expect(ports[0].service).toBe('postgres');
    expect(ports[0].entry).toBe('127.0.0.1:5433:5432');
  });

  it('アンカー付きの見出しも unparsed として残す(見落とさない)', () => {
    const yaml = fixture(['services:', '  pg: &pg', '    ports:', '      - "5433:5432"']);
    const result = evaluatePorts(collectPublishedPorts(yaml));
    expect(result.ok).toBe(false);
    expect(result.violations[0]).toMatchObject({ service: '(unknown)', line: 2 });
  });

  it('解釈できないサービス見出しは unparsed として残す(黙って落とさない)', () => {
    const yaml = fixture([
      'services:',
      '  "q-svc":',
      '    ports:',
      '      - "127.0.0.1:5433:5432"',
    ]);
    const result = evaluatePorts(collectPublishedPorts(yaml));
    expect(result.ok).toBe(false);
    expect(result.violations[0]).toMatchObject({ service: '(unknown)', line: 2 });
  });

  it('インデントなしの並び(ports: と同じ深さ)も読む', () => {
    const yaml = fixture(['services:', '  pg:', '    ports:', '    - "5433:5432"']);
    const ports = collectPublishedPorts(yaml);
    expect(ports).toHaveLength(1);
    expect(ports[0].entry).toBe('5433:5432');
  });

  it('インデントなしの並びでもループバックは通る', () => {
    const yaml = fixture(['services:', '  pg:', '    ports:', '    - "127.0.0.1:5433:5432"']);
    const result = evaluatePorts(collectPublishedPorts(yaml));
    expect(result.ok).toBe(true);
    expect(result.total).toBe(1);
  });

  it('解釈できない宣言は unparsed として残す(黙って無視しない)', () => {
    const yaml = fixture(['services:', '  pg:', '    ports: 5433:5432']);
    const ports = collectPublishedPorts(yaml);
    expect(ports).toHaveLength(1);
    expect(ports[0].unparsed).toBe('5433:5432');
  });

  it('ロング形式(- target: ...)は unparsed として残す', () => {
    const yaml = fixture(['services:', '  pg:', '    ports:', '      - target: 5432']);
    const ports = collectPublishedPorts(yaml);
    expect(ports).toHaveLength(1);
    expect(ports[0].unparsed).toBe('target: 5432');
  });

  it('ports ブロックの外の値を拾わない', () => {
    const yaml = fixture([
      'services:',
      '  web:',
      '    command:',
      "      - 'node server.js'",
      '    ports:',
      "      - '127.0.0.1:3000:3000'",
      '    environment:',
      "      - 'PORT=3000'",
    ]);
    const ports = collectPublishedPorts(yaml);
    expect(ports).toHaveLength(1);
    expect(ports[0].entry).toBe('127.0.0.1:3000:3000');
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

  it('0.0.0.0 をそのまま返す', () => {
    expect(hostBinding('0.0.0.0:9090:9090')).toBe('0.0.0.0');
  });
});

describe('evaluatePorts', () => {
  it('すべてループバックなら ok', () => {
    const result = evaluatePorts([{ service: 'api', line: 1, entry: '127.0.0.1:3001:3001' }]);
    expect(result.ok).toBe(true);
    expect(result.total).toBe(1);
  });

  it('解釈できない宣言は違反として返す(検査できないものを通さない)', () => {
    const result = evaluatePorts([{ service: 'pg', line: 3, unparsed: '5433:5432' }]);
    expect(result.ok).toBe(false);
    expect(result.violations[0]).toMatchObject({ service: 'pg', line: 3, binding: null });
  });

  it('束縛が無い/別アドレスなら違反として返す', () => {
    const result = evaluatePorts([
      { service: 'postgres', line: 21, entry: '${POSTGRES_PORT:-5433}:5432' },
    ]);
    expect(result.ok).toBe(false);
    expect(result.violations[0]).toMatchObject({ service: 'postgres', line: 21, binding: null });
  });
});

describe('実際の docker-compose.yml', () => {
  it('公開ポートはすべて 127.0.0.1 に束縛されている(ADR-0032)', () => {
    const yaml = readFileSync(join(ROOT, 'docker-compose.yml'), 'utf8');
    const result = evaluatePorts(collectPublishedPorts(yaml));
    expect(result.violations).toEqual([]);
    expect(result.total).toBeGreaterThan(0);
  });
});
