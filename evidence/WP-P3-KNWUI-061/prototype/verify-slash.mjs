import assert from 'node:assert/strict';
import path from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const cases = [
  { label: '見出し2', html: '<h2>確認</h2>', block: { type: 'heading', attrs: { level: 2 } } },
  { label: '見出し3', html: '<h3>確認</h3>', block: { type: 'heading', attrs: { level: 3 } } },
  {
    label: '番号付き手順',
    html: '<ol><li><p>確認</p></li></ol>',
    block: { type: 'orderedList', attrs: { start: 1, type: null } },
  },
  { label: '箇条書き', html: '<ul><li><p>確認</p></li></ul>', block: { type: 'bulletList' } },
  {
    label: 'コードブロック',
    html: '<pre><code>確認</code></pre>',
    block: { type: 'codeBlock', attrs: { language: null } },
  },
];
const menu = (p) => p.getByRole('listbox', { name: '記事のコマンド' });
const editor = (p) => p.getByRole('textbox', { name: '記事本文' });
async function fresh(t, url) {
  await t.page.goto(url);
  await t.ready();
  await editor(t.page).click();
}
async function choose(t, query, label) {
  await editor(t.page).click();
  await t.page.keyboard.insertText('/' + query);
  await menu(t.page).getByRole('option', { name: label, exact: true }).click();
  await menu(t.page).waitFor({ state: 'detached' });
}
function expectedDoc(block) {
  const content = [{ type: 'text', text: '確認' }];
  const isList = ['bulletList', 'orderedList'].includes(block.type);
  return {
    type: 'doc',
    content: [
      {
        ...block,
        content: isList
          ? [{ type: 'listItem', content: [{ type: 'paragraph', content }] }]
          : content,
      },
    ],
  };
}
export async function verifySlash(run, { url, engine, out }) {
  await run('S1', async (t) => {
    const { page, evidence } = t;
    await editor(page).click();
    await page.keyboard.type('/');
    const options = menu(page).getByRole('option');
    await options.last().waitFor();
    await menu(page).getByRole('option', { name: 'コードブロック' }).waitFor();
    assert.deepEqual(
      await options.allTextContents(),
      cases.map((c) => c.label),
    );
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowUp');
    assert.equal(await menu(page).locator('[aria-selected=true]').innerText(), '見出し3');
    await page.keyboard.press('Enter');
    await page.keyboard.insertText('確認');
    await t.snapshot('矢印・Enter', expectedDoc(cases[1].block), cases[1].html);
    await fresh(t, url);
    await page.keyboard.insertText('/手順');
    assert.equal(
      await menu(page).getByRole('option', { name: '番号付き手順' }).innerText(),
      '番号付き手順',
    );
    assert.equal(await menu(page).getByRole('option').count(), 1);
    await page.keyboard.press('Enter');
    await page.keyboard.insertText('確認');
    await t.snapshot(
      '日本語で絞り込み（確定済みテキスト）',
      expectedDoc(cases[2].block),
      cases[2].html,
    );
    assert.match(await t.status(), /保存 0 回 · レビュー 0 回/);
    await fresh(t, url);
    await page.keyboard.insertText('後続');
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.type('/h2');
    await menu(page).getByRole('option', { name: '見出し2' }).click();
    assert.equal(await t.html(), '<h2>後続</h2>');
    evidence.observations.push({ suffixPreserved: await t.html() });
  });
  await run('S2', async (t) => {
    const { page, evidence } = t;
    await editor(page).click();
    await page.keyboard.type('/h');
    await menu(page).waitFor();
    await page.keyboard.press('Escape');
    await menu(page).waitFor({ state: 'detached' });
    assert.equal(await t.html(), '<p>/h</p>');
    await fresh(t, url);
    await page.keyboard.type('/');
    await menu(page).waitFor();
    assert.equal(await t.openSource(), '<p>/</p>');
    await menu(page).waitFor({ state: 'detached' });
    await t.sourceField.fill('<p>/source</p>');
    assert.equal(await menu(page).count(), 0);
    await t.button('適用').click();
    assert.equal(await t.html(), '<p>/source</p>');
    const excluded = [
      ['本文', '<p>前</p>', '前/'],
      ['URL', '<p>https://example.org</p>', 'https://example.org/'],
      ['インラインコード', '<p><code>ab</code></p>', '/ab'],
      ['コードブロック', '<pre><code>ab</code></pre>', '/ab'],
    ];
    for (const [label, input, want] of excluded) {
      await fresh(t, url);
      await t.apply(input);
      const body = editor(page);
      await body.click();
      await body.evaluate((el, atStart) => {
        const node = el.querySelector('code')?.firstChild ?? el.querySelector('p').firstChild;
        const sel = getSelection();
        sel.collapse(node, atStart ? 0 : node.length);
      }, want.startsWith('/'));
      await page.keyboard.type('/');
      assert.equal(await menu(page).count(), 0);
      const visible = await t.preview.textContent();
      assert.equal(visible, want);
      evidence.observations.push({ label, expected: want, visible, html: await t.html() });
    }
    await fresh(t, url);
    await page.keyboard.insertText('/zzz');
    await menu(page).getByText('候補がありません').waitFor();
    await page.keyboard.press('Escape');
    assert.equal(await t.html(), '<p>/zzz</p>');
  });
  await run('S3', async (t) => {
    for (const { label, block, html } of cases) {
      await fresh(t, url);
      await choose(t, '', label);
      await t.page.keyboard.insertText('確認');
      const doc = expectedDoc(block);
      for (let cycle = 1; cycle <= 3; cycle++) {
        const actual = await t.openSource();
        assert.equal(actual, html);
        await t.apply(actual);
        await t.snapshot(label + ' 往復' + cycle, doc, html);
      }
      await t.save();
      await t.page.reload();
      await t.ready();
      await t.snapshot(label + ' 再読込', doc, html);
    }
  });
  await run('S4', async (t) => {
    const { page, evidence } = t;
    for (const width of [1440, 375])
      for (const theme of ['light', 'dark']) {
        await page.setViewportSize({ width, height: 900 });
        await page.emulateMedia({ colorScheme: theme });
        await fresh(t, url);
        await page.keyboard.type('/');
        await menu(page).getByText('見出し2').waitFor();
        await page.keyboard.press('ArrowDown');
        const active = await editor(page).getAttribute('aria-activedescendant');
        assert.equal(
          active,
          await menu(page).getByRole('option', { name: '見出し3' }).getAttribute('id'),
        );
        const box = await menu(page).boundingBox();
        assert.ok(
          box.x >= 0 && box.x + box.width <= width + 1 && box.y >= 0 && box.y + box.height <= 901,
        );
        await page.addScriptTag({ path: require.resolve('axe-core/axe.min.js') });
        const violations = await page.evaluate(async () =>
          (await axe.run(document)).violations.map((v) => ({ id: v.id, impact: v.impact })),
        );
        assert.deepEqual(
          violations.filter((v) => ['critical', 'serious'].includes(v.impact)),
          [],
        );
        const screenshot = [engine, width, theme, 'slash'].join('-') + '.png';
        await page.screenshot({ path: path.join(out, screenshot), fullPage: true });
        evidence.observations.push({ width, theme, box, violations, screenshot });
      }
    await fresh(t, url);
    await page.keyboard.insertText('/手順');
    await menu(page).getByText('番号付き手順').waitFor();
    for (const init of [{ isComposing: true }, { keyCode: 229 }]) {
      await editor(page).dispatchEvent('keydown', {
        key: 'Enter',
        code: 'Enter',
        bubbles: true,
        ...init,
      });
      assert.equal(await t.html(), '<p>/手順</p>');
      assert.match(await t.status(), /保存 0 回 · レビュー 0 回/);
      await menu(page).getByText('番号付き手順').waitFor();
      evidence.observations.push({
        syntheticEnter: init,
        retained: await t.html(),
        status: await t.status(),
      });
    }
    await page.keyboard.press('Enter');
    await page.keyboard.insertText('確認');
    await t.snapshot('通常Enterで1回実行', expectedDoc(cases[2].block), cases[2].html);
  });
}
