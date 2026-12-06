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
  let portsIndent = 0;
  let itemIndent = null;

  function pushItem(serviceName, lineNumber, line) {
    const entry = entryValue(line);
    // ロング形式(- target: 80 など)は束縛を読めないため通さない
    if (/^[A-Za-z_]+:/.test(entry)) {
      ports.push({ service: serviceName, line: lineNumber, unparsed: entry });
    } else {
      ports.push({ service: serviceName, line: lineNumber, entry });
    }
  }

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();
    if (trimmed === '' || trimmed.startsWith('#')) continue;
    const indent = indentOf(line);

    if (indent === 0) {
      inServices = /^services:(\s*#.*)?$/.test(trimmed);
      service = null;
      inPorts = false;
      continue;
    }
    if (!inServices) continue;

    if (indent === 2) {
      const header = trimmed.match(/^([A-Za-z0-9_.-]+):(\s*#.*)?$/);
      if (header) {
        service = header[1];
        inPorts = false;
        continue;
      }
      // services: の直下(深さ2)は**必ずサービス見出し**である。
      // 解釈できない形(アンカー `&name` など)は、所属不明の公開ポートを黙って落とさないよう
      // **失敗**させる(fail closed)。
      service = null;
      inPorts = false;
      ports.push({ service: '(unknown)', line: i + 1, unparsed: trimmed });
      continue;
    }
    if (!service) continue;

    if (!inPorts && indent === 4 && trimmed.startsWith('ports:')) {
      const rest = trimmed.slice('ports:'.length).trim();
      portsIndent = indent;
      itemIndent = null;
      if (rest === '' || rest.startsWith('#')) {
        inPorts = true;
        continue;
      }
      if (rest.startsWith('[') && rest.endsWith(']')) {
        // フロー形式: ports: [ "127.0.0.1:5433:5432", ... ]
        for (const item of rest.slice(1, -1).split(',')) {
          const value = item.trim();
          if (value === '') continue;
          ports.push({ service, line: i + 1, entry: entryValue(value) });
        }
        continue;
      }
      // 解釈できない宣言は**通さない**(黙って無視すると検査の穴になる)
      ports.push({ service, line: i + 1, unparsed: rest });
      continue;
    }

    if (inPorts) {
      if (trimmed.startsWith('- ')) {
        // YAML の「インデントなしの並び」は ports: と同じ深さに来る。
        // 先頭要素の深さを覚えて、同じ深さの要素だけを読む。
        if (itemIndent === null) itemIndent = indent;
        if (indent === itemIndent) {
          pushItem(service, i + 1, line);
          continue;
        }
        // 覚えた深さと違う並びは解釈しない(通さない)
        ports.push({ service, line: i + 1, unparsed: trimmed });
        continue;
      }
      if (indent <= portsIndent) {
        inPorts = false; // ブロックの終わり(この行は通常のキー)
      } else {
        // 要素の継続行(ロング形式のフィールド等)。要素側で処理済み。
        continue;
      }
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
    if (port.unparsed !== undefined) {
      violations.push({ ...port, binding: null });
      continue;
    }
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
    const shown = v.unparsed !== undefined ? v.unparsed : v.entry;
    const reason =
      v.unparsed !== undefined
        ? 'は形式を解釈できないため検査できません'
        : 'はループバックに束縛されていません(束縛: ' + (v.binding ?? '未指定 = 0.0.0.0') + ')';
    console.error('NG   ' + v.service + ':' + v.line + ' ' + shown + ' ' + reason);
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
