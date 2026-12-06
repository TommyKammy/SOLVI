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
