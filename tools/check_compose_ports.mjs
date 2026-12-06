#!/usr/bin/env node
/**
 * 公開ポートの束縛アドレスを検査する (SEC-14 / ADR-0032 / WP-P1-CI-067)
 *
 * docker-compose.yml がホストへ公開するポートは 127.0.0.1 に束縛する。
 * 0.0.0.0 で出すと、同一ネットワークの他端末から DB・メトリクス・管理 UI に到達できる。
 *
 * なぜ docker compose config を使わないか: compose の required 変数は .env が無いと
 * 解決できず、CI の静的検査(環境変数を用意しない)では使えない。ここで見たいのは
 * 「記述された束縛アドレス」だけなので、YAML の ports ブロックを直接読む。
 *
 * 使い方: node tools/check_compose_ports.mjs [ファイル]
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

export const LOOPBACK = '127.0.0.1';

function indentOf(line) {
  return line.length - line.trimStart().length;
}

function entryValue(line) {
  let raw = line.trim();
  if (raw.startsWith('- ')) raw = raw.slice(2).trim();
  const quote = raw[0];
  if (quote === "'" || quote === '"') {
    const end = raw.indexOf(quote, 1);
    raw = end > 0 ? raw.slice(1, end) : raw.slice(1);
  }
  return raw.split(' #')[0].trim();
}

export function collectPublishedPorts(yaml) {
  const lines = yaml.split(String.fromCharCode(10));
  const ports = [];
  let inServices = false;
  let service = null;
  let inPorts = false;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();
    if (trimmed === '' || trimmed.startsWith('#')) continue;
    const indent = indentOf(line);

    if (indent === 0) {
      inServices = trimmed === 'services:';
      service = null;
      inPorts = false;
      continue;
    }
    if (!inServices) continue;

    if (indent === 2 && trimmed.endsWith(':')) {
      service = trimmed.slice(0, -1);
      inPorts = false;
      continue;
    }
    if (!service) continue;

    if (indent === 4 && trimmed === 'ports:') {
      inPorts = true;
      continue;
    }
    if (inPorts) {
      if (indent === 6 && trimmed.startsWith('- ')) {
        ports.push({ service, line: i + 1, entry: entryValue(line) });
        continue;
      }
      inPorts = false;
    }
  }
  return ports;
}

export function hostBinding(entry) {
  const placeholders = [];
  const flattened = entry.replace(/[$]{[^}]*}/g, function (match) {
    placeholders.push(match);
    return '__VAR' + (placeholders.length - 1) + '__';
  });
  const parts = flattened.split(':');
  if (parts.length < 3) return null;
  const head = parts[0];
  return head.startsWith('__VAR') ? null : head;
}

export function evaluatePorts(ports) {
  const violations = [];
  for (const port of ports) {
    const binding = hostBinding(port.entry);
    if (binding !== LOOPBACK) {
      violations.push({ ...port, binding });
    }
  }
  return { ok: violations.length === 0, total: ports.length, violations };
}

function main() {
  const path =
    process.argv[2] ?? join(fileURLToPath(new URL('..', import.meta.url)), 'docker-compose.yml');
  const yaml = readFileSync(path, 'utf8');
  const ports = collectPublishedPorts(yaml);
  const result = evaluatePorts(ports);

  if (result.ok) {
    console.log(
      'OK: 公開ポートはすべて ' + LOOPBACK + ' に束縛されています(' + result.total + ' 件)',
    );
    return;
  }
  for (const v of result.violations) {
    console.error(
      'NG   ' +
        v.service +
        ':' +
        v.line +
        ' ' +
        v.entry +
        ' はループバックに束縛されていません' +
        '(束縛: ' +
        (v.binding ?? '未指定 = 0.0.0.0') +
        ')',
    );
  }
  console.error(
    String.fromCharCode(10) +
      result.violations.length +
      ' 件の公開ポートが 127.0.0.1 束縛ではありません(ADR-0032)。',
  );
  process.exitCode = 1;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main();
}
