#!/usr/bin/env node
/**
 * 公開ポートの束縛アドレスを検査する (SEC-14 / ADR-0032 / WP-P1-CI-067)
 *
 * docker-compose.yml がホストへ公開するポートは 127.0.0.1 に束縛する。
 * 0.0.0.0 で出すと、同一ネットワークの他端末から DB・メトリクス・管理 UI に到達できる。
 *
 * **YAML の解釈は `yaml` に任せる。** 手書きの部分パーサでは、引用符付きのキー・アンカー・
 * 複数行の並びなどを取りこぼし、「無かったこと」にしてしまう(実際にレビューで4種類見つかった)。
 * 解釈できない記述は通さず、**失敗**させる(fail closed)。
 *
 * なぜ docker compose config を使わないか: compose の必須変数は .env が無いと解決できず、
 * CI の静的検査(環境変数を用意しない)では使えない。ここで見たいのは記述だけである。
 *
 * 使い方: node tools/check_compose_ports.mjs [ファイル]
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { parse } from 'yaml';

export const LOOPBACK = '127.0.0.1';

export function collectPublishedPorts(document) {
  if (document && typeof document === 'object' && document.include !== undefined) {
    // トップレベルの include は別ファイルの資源をこのアプリの一部にする。
    // このファイルからは中身を読めないため、黙って通さず失敗させる。
    return [{ service: '(include)', unparsed: 'include(外部ファイルは検査できません)' }];
  }
  const services = document && typeof document === 'object' ? document.services : undefined;
  if (!services || typeof services !== 'object') return [];

  const ports = [];
  for (const [service, config] of Object.entries(services)) {
    if (config && typeof config === 'object' && config.extends !== undefined) {
      // 別ファイルの service を継承すると、その ports はこのファイルからは読めない。
      // 黙って「無い」ことにすると検査の穴になるため失敗させる。
      ports.push({ service, unparsed: 'extends(外部ファイルの継承は検査できません)' });
      continue;
    }
    const declared = config && typeof config === 'object' ? config.ports : undefined;
    if (declared === undefined) continue;
    if (!Array.isArray(declared)) {
      ports.push({ service, unparsed: String(declared) });
      continue;
    }
    for (const entry of declared) {
      if (typeof entry === 'string') {
        ports.push({ service, entry });
      } else if (entry && typeof entry === 'object') {
        // ロング形式は host_ip が明示されているときだけ評価できる
        if (typeof entry.host_ip === 'string') {
          ports.push({
            service,
            entry:
              entry.host_ip +
              ':' +
              String(entry.published ?? '') +
              ':' +
              String(entry.target ?? ''),
          });
        } else {
          ports.push({ service, unparsed: JSON.stringify(entry) });
        }
      } else {
        ports.push({ service, unparsed: String(entry) });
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

export function checkComposeText(text) {
  let document;
  try {
    // Compose は YAML のマージキー(`<<: *anchor`)を解決する。既定の YAML 1.2 では
    // merge は無効のため、有効にしないと**マージで継承した ports を読み落とす**。
    document = parse(text, { merge: true });
  } catch (error) {
    const message = error && error.message ? error.message : String(error);
    return { ok: false, total: 0, violations: [], parseError: message };
  }
  const ports = collectPublishedPorts(document);
  return evaluatePorts(ports);
}

function main() {
  const path =
    process.argv[2] ?? join(fileURLToPath(new URL('..', import.meta.url)), 'docker-compose.yml');
  const yaml = readFileSync(path, 'utf8');
  const result = checkComposeText(yaml);

  if (result.parseError) {
    console.error('NG   YAML を解釈できません: ' + result.parseError);
    process.exitCode = 1;
    return;
  }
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
    console.error('NG   ' + v.service + '  ' + shown + ' ' + reason);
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
