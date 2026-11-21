import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import fs from 'node:fs/promises';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { chromium, webkit } from 'playwright';
import { verifyEditorTools } from './verify-editor-tools.mjs';
import { verifyTableEditing } from './verify-table-edit.mjs';
import { verifySlash } from './verify-slash.mjs';
import { source, canonical, expected } from './fixtures.mjs';

const out = path.resolve(process.argv[2] ?? '../latest');
await fs.mkdir(out, { recursive: true });
const require = createRequire(import.meta.url);
const server = spawn(
  process.execPath,
  [require.resolve('next/dist/bin/next'), 'start', '-H', '127.0.0.1', '-p', '0'],
  {
    cwd: fileURLToPath(new URL('.', import.meta.url)),
    env: { ...process.env, NEXT_TELEMETRY_DISABLED: '1' },
    stdio: ['ignore', 'pipe', 'pipe'],
  },
);
let logs = '',
  url;
server.stdout.on('data', (chunk) => {
  logs += chunk;
  url = logs.match(/http:\/\/127\.0\.0\.1:\d+/)?.[0];
});
server.stderr.on('data', (chunk) => {
  logs += chunk;
});
const results = [];
const write = (file, data) =>
  fs.writeFile(path.join(out, file), JSON.stringify(data, null, 2) + '\n');
try {
  for (let i = 0; i < 100 && !url && server.exitCode === null; i++) await delay(100);
  assert.ok(url, logs);
  for (const [engine, launcher] of Object.entries({ chromium, webkit })) {
    const options =
      engine === 'chromium' && process.env.CHROME_CHANNEL
        ? { channel: process.env.CHROME_CHANNEL }
        : {};
    const browser = await launcher.launch(options);
    try {
      async function run(id, test) {
        const context = await browser.newContext({
          viewport: { width: 1440, height: 900 },
          locale: 'ja-JP',
        });
        const page = await context.newPage();
        page.setDefaultTimeout(10000);
        const evidence = {
          id,
          engine,
          browser: browser.version(),
          trial: 1,
          started: new Date().toISOString(),
          observations: [],
          pageErrors: [],
        };
        page.on('pageerror', (error) => evidence.pageErrors.push(error.message));
        const button = (name) => page.getByRole('button', { name, exact: true });
        const sourceField = page
          .getByLabel('HTMLソース', { exact: true })
          .filter({ visible: true });
        const preview = page.getByRole('article', { name: '公開プレビュー' });
        const getDoc = async () => JSON.parse(await page.locator('#document-json').textContent());
        const html = () => preview.innerHTML();
        const status = () => page.getByRole('status').first().innerText();
        async function openSource() {
          await button('HTMLソース').click();
          return sourceField.inputValue();
        }
        async function apply(input) {
          if (!(await sourceField.isVisible())) await openSource();
          await sourceField.fill(input);
          await button('適用').click();
          if (await sourceField.isVisible())
            throw Error(await page.locator('form [role=alert]').innerText());
        }
        async function snapshot(label, document, markup) {
          const actualDoc = await getDoc(),
            actualHtml = await html();
          evidence.observations.push({
            label,
            expectedDoc: document,
            actualDoc,
            expectedHTML: markup,
            actualHTML: actualHtml,
            status: await status(),
          });
          assert.deepEqual(actualDoc, document);
          assert.equal(actualHtml, markup);
        }
        async function save() {
          await button('下書きを保存').click();
          await page.getByText(/^保存済み ·/).waitFor();
        }
        async function ready() {
          await page.waitForFunction(
            () => !!document.querySelector('fieldset:not(:disabled) .tiptap'),
          );
        }
        try {
          await page.goto(url);
          await ready();
          await test({
            page,
            button,
            sourceField,
            preview,
            getDoc,
            html,
            status,
            openSource,
            apply,
            snapshot,
            save,
            ready,
            evidence,
          });
          assert.deepEqual(evidence.pageErrors, []);
          evidence.result = 'PASS';
        } catch (e) {
          evidence.result = 'FAIL';
          evidence.failure = e.stack;
          console.error(engine, id, e.message);
        } finally {
          const file = engine + '-' + id + '.json';
          await write(file, evidence);
          results.push({ id, engine, browser: evidence.browser, result: evidence.result, file });
          await context.close();
        }
      }
      await run('H1', async ({ page, evidence, apply, openSource, snapshot, save, ready }) => {
        evidence.input = source;
        await apply(source);
        for (let i = 1; i <= 3; i++) {
          const exported = await openSource();
          evidence.observations.push({ cycle: i, exported });
          assert.equal(exported, canonical);
          await apply(exported);
          await snapshot('往復' + i, expected(), canonical);
        }
        await save();
        await page.reload();
        await ready();
        await snapshot('保存・再読込', expected(), canonical);
      });
      await run('H2', async ({ page, evidence, apply, openSource, snapshot, save, button }) => {
        await apply(source);
        const modified = (await openSource())
          .replace('<li><p>閉じる', '<li><p>点検</p></li><li><p>閉じる')
          .replace('b=2', 'b=2&amp;c=3');
        evidence.input = modified;
        await apply(modified);
        const third = page.locator('.tiptap > ol > li').nth(2).locator('p');
        await third.evaluate((p) => {
          p.closest('[contenteditable]').focus();
          const range = document.createRange();
          range.selectNodeContents(p);
          const sel = getSelection();
          sel.removeAllRanges();
          sel.addRange(range);
        });
        await button('太字').click();
        const intended = modified.replace('<p>閉じる</p>', '<p><strong>閉じる</strong></p>');
        await snapshot('ビジュアル編集後', expected(true), intended);
        const exported = await openSource();
        evidence.observations.push({ exported });
        assert.equal(exported, intended);
        await button('取消').click();
        await save();
        await snapshot('保存後', expected(true), intended);
      });
      await run('H3', async ({ button, evidence, apply, openSource, snapshot }) => {
        const variants = [
          source,
          canonical.replace(
            'href="https://example.org/help?a=1&amp;b=2"',
            "href='https://example.org/help?a=1&#38;b=2'",
          ),
        ];
        for (const input of variants) {
          evidence.observations.push({ input });
          await apply(input);
          await snapshot('正規化', expected(), canonical);
          assert.equal(await openSource(), canonical);
          await button('取消').click();
        }
      });
      await run(
        'H4',
        async ({ page, evidence, apply, openSource, sourceField, button, snapshot, status }) => {
          await apply(source);
          for (const [input, reason] of [
            ['<figure></figure>', '未対応の要素'],
            ['<p class="test">本文</p>', '未対応の属性'],
            ['<p><a href="mailto:test@example.org">連絡</a></p>', 'HTTPS'],
            ['<p><a href="', '構文'],
          ]) {
            await openSource();
            await sourceField.fill(input);
            await button('適用').click();
            const error = await page.locator('form [role=alert]').innerText();
            evidence.observations.push({ input, error, retained: await sourceField.inputValue() });
            assert.ok(error.includes(reason) && /\d+行\d+列/.test(error));
            assert.equal(await sourceField.inputValue(), input);
            assert.match(await status(), /保存 0 回/);
            await snapshot('拒否後', expected(), canonical);
            await apply(canonical);
          }
          for (const doc of [
            { type: 'doc', content: [{ type: 'unknown' }] },
            {
              type: 'doc',
              content: [
                {
                  type: 'paragraph',
                  content: [
                    {
                      type: 'text',
                      text: '連絡',
                      marks: [{ type: 'link', attrs: { href: 'mailto:test@example.org' } }],
                    },
                  ],
                },
              ],
            },
          ]) {
            const response = await page.request.post(url + '/api/validate', { data: doc });
            const body = await response.json();
            evidence.observations.push({
              request: doc,
              httpStatus: response.status(),
              response: body,
            });
            assert.equal(response.status(), 422);
            assert.ok(body.error);
          }
        },
      );
      await run(
        'H5',
        async ({
          page,
          evidence,
          apply,
          openSource,
          sourceField,
          button,
          snapshot,
          status,
          save,
          ready,
        }) => {
          await apply(source);
          await openSource();
          await sourceField.fill('<p>取消対象</p>');
          await button('取消').click();
          await snapshot('取消後', expected(), canonical);
          await openSource();
          await sourceField.fill('<p>変更済</p>');
          for (const name of ['下書きを保存', 'レビューを試す']) {
            assert.ok(await button(name).isDisabled());
            await button(name).evaluate((b) => b.click());
          }
          evidence.observations.push({ blocked: await status() });
          assert.match(await status(), /保存 0 回 · レビュー 0 回/);
          await button('適用').click();
          assert.match(await status(), /^未保存/);
          await save();
          await page.reload();
          await ready();
          await snapshot(
            '再読込後',
            {
              type: 'doc',
              content: [{ type: 'paragraph', content: [{ type: 'text', text: '変更済' }] }],
            },
            '<p>変更済</p>',
          );
          assert.match(await status(), /保存 1 回 · レビュー 0 回/);
        },
      );
      await run('H6', async ({ page, evidence, button, apply, save, html, ready }) => {
        await button('旧本文から新規作成').click();
        await ready();
        await save();
        await page.reload();
        await ready();
        const legacy = await html();
        assert.equal(legacy, '<p>入力値は &lt;設定値&gt;</p>');
        const start = async () => {
          await button('手順テンプレートから新規作成').click();
          await ready();
        };
        const original = ['対象者', '手順', '完了確認']
          .map((h) => '<h2>' + h + '</h2><p></p>')
          .join('');
        await start();
        await save();
        const first = page.url();
        await start();
        await save();
        const second = page.url();
        assert.notEqual(first, second);
        const changed = original.replace('<p></p>', '<p>担当者</p>');
        await apply(changed);
        await save();
        await page.reload();
        await ready();
        const edited = await html();
        assert.equal(edited, changed);
        await page.goto(first);
        await ready();
        const other = await html();
        assert.equal(other, original);
        await start();
        const fromOriginal = await html();
        assert.equal(fromOriginal, original);
        evidence.observations.push({
          legacy,
          first: new URL(first).search,
          second: new URL(second).search,
          expectedTemplate: original,
          edited,
          other,
          fromOriginal,
        });
      });
      await verifySlash(run, { url, engine, out });
      await verifyTableEditing(run, { engine, out });
      await verifyEditorTools(run, { engine, out });
      await run('U1', async ({ page, button, sourceField, evidence, status }) => {
        async function tabTo(locator) {
          for (let i = 0; i < 28; i++) {
            if (await locator.evaluate((el) => el === document.activeElement)) return;
            await page.keyboard.press(
              engine === 'webkit' && process.platform === 'darwin' ? 'Alt+Tab' : 'Tab',
            );
          }
          throw Error('キーボードで到達できません ' + locator.toString());
        }
        await tabTo(page.locator('.tiptap'));
        await page.keyboard.type('Keyboard');
        await tabTo(button('HTMLソース'));
        await page.keyboard.press('Enter');
        await tabTo(sourceField);
        await page.keyboard.press('End');
        await page.keyboard.type('<p>Two</p>');
        await tabTo(button('適用'));
        await page.keyboard.press('Enter');
        await tabTo(button('HTMLソース'));
        await page.keyboard.press('Enter');
        await tabTo(button('取消'));
        await page.keyboard.press('Enter');
        await tabTo(button('下書きを保存'));
        await page.keyboard.press('Enter');
        await page.getByText(/^保存済み ·/).waitFor();
        evidence.observations.push({ keyboard: await status() });
        for (const width of [1440, 375])
          for (const theme of ['light', 'dark']) {
            await page.setViewportSize({ width, height: 900 });
            await page.emulateMedia({ colorScheme: theme });
            for (const mode of ['visual', 'source']) {
              if (mode === 'source') {
                await button('HTMLソース').click();
                await sourceField.fill('<figure></figure>');
                await button('適用').click();
                assert.ok(await sourceField.evaluate((e) => document.activeElement === e));
              }
              const overflow = await page.evaluate(
                () =>
                  document.documentElement.scrollWidth > innerWidth ||
                  [...document.querySelectorAll('button')]
                    .filter((b) => b.offsetWidth)
                    .some(
                      (b) =>
                        b.getBoundingClientRect().right > innerWidth ||
                        b.getBoundingClientRect().left < 0,
                    ),
              );
              assert.equal(overflow, false);
              await page.addScriptTag({ path: require.resolve('axe-core/axe.min.js') });
              const violations = await page.evaluate(async () =>
                (await axe.run(document)).violations.map((v) => ({
                  id: v.id,
                  impact: v.impact,
                  nodes: v.nodes.map((n) => n.target),
                })),
              );
              const file = [engine, width, theme, mode].join('-') + '.png';
              await page.screenshot({ path: path.join(out, file), fullPage: true });
              evidence.observations.push({
                width,
                theme,
                mode,
                overflow,
                violations,
                screenshot: file,
              });
              assert.deepEqual(
                violations.filter((v) => ['serious', 'critical'].includes(v.impact)),
                [],
              );
              if (mode === 'source') await button('取消').click();
            }
          }
      });
    } finally {
      await browser.close();
    }
  }
} finally {
  server.kill('SIGTERM');
  if (server.exitCode === null && server.signalCode === null) await once(server, 'exit');
  await write('results.json', results);
}
console.log(results.map((r) => r.engine + ' ' + r.id + ' ' + r.result).join('\n'));
if (results.length !== 36 || results.some((r) => r.result !== 'PASS')) process.exitCode = 1;
