import assert from 'node:assert/strict';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const txt = (text, mark) => ({ type: 'text', text, ...(mark && { marks: [{ type: mark }] }) });
const para = (...content) => ({ type: 'paragraph', content });
const table = {
  type: 'table',
  content: [{ type: 'tableRow', content: [{ type: 'tableCell', content: [para(txt('セル'))] }] }],
};
const tableHTML = '<table><tbody><tr><td><p>セル</p></td></tr></tbody></table>';
async function roundTrip(t, children, html) {
  const doc = { type: 'doc', content: children };
  for (let n = 1; n <= 3; n++) {
    assert.equal(await t.openSource(), html);
    await t.apply(html);
    await t.snapshot('HTML往復' + n, doc, html);
  }
  await t.save();
  await t.page.reload();
  await t.ready();
  await t.snapshot('保存・再読込', doc, html);
}
export async function verifyEditorTools(run, { engine, out }) {
  await run('F1', async (t) => {
    const { page } = t;
    const editor = page.locator('.tiptap');
    const menu = page.getByRole('group', { name: '選択範囲の書式' });
    const mark = (name) => menu.getByRole('button', { name: '選択範囲を' + name, exact: true });
    await page.setViewportSize({ width: 375, height: 900 });
    await t.button('表を挿入').click();
    assert.equal(await editor.locator('tr').count(), 3);
    await t.button('元に戻す').click();
    await editor.click();
    await page.keyboard.type('pre bold');
    assert.equal(await menu.count(), 0);
    for (let i = 0; i < 4; i++) await page.keyboard.press('Shift+ArrowLeft');
    await mark('太字').click();
    assert.equal(await mark('太字').getAttribute('aria-pressed'), 'true');
    assert.equal(await t.html(), '<p>pre <strong>bold</strong></p>');
    await mark('太字').click();
    assert.equal(await t.html(), '<p>pre bold</p>');
    await mark('太字').click();
    const expectedBase = '<p>pre <strong>bold</strong></p><p>italic</p>' + tableHTML;
    await t.apply(expectedBase);
    assert.equal(await menu.count(), 0);
    await editor.getByText('italic', { exact: true }).dblclick();
    await mark('斜体').click();
    await editor.getByText('セル', { exact: true }).dblclick();
    await mark('インラインコード').click();
    await page.addScriptTag({ path: require.resolve('axe-core/axe.min.js') });
    const violations = await page.evaluate(async () =>
      (await axe.run(document)).violations.map((v) => v.id),
    );
    assert.deepEqual(violations, []);
    const rect = await menu.boundingBox();
    assert.ok(rect.x >= 0 && rect.x + rect.width <= 376);
    const image = engine + '-selection-icons.png';
    await page.screenshot({ path: path.join(out, image), fullPage: true });
    const toolbar = page.getByRole('toolbar', { name: '表の編集' });
    for (const name of [
      '上に行を追加',
      '下に行を追加',
      '行を削除',
      '左に列を追加',
      '右に列を追加',
      '列を削除',
    ]) {
      const b = toolbar.getByRole('button', { name, exact: true });
      assert.equal(await b.getAttribute('title'), name);
      assert.equal(await b.locator('svg[aria-hidden=true] use').count(), 1);
    }
    t.evidence.observations.push({ width: 375, rect, violations, screenshot: image });
    await page.keyboard.press('ArrowRight');
    await menu.waitFor({ state: 'detached' });
    const finalHTML = expectedBase
      .replace('>italic<', '><em>italic</em><')
      .replace('>セル<', '><code>セル</code><');
    const markedTable = structuredClone(table);
    markedTable.content[0].content[0].content = [para(txt('セル', 'code'))];
    await roundTrip(
      t,
      [para(txt('pre '), txt('bold', 'bold')), para(txt('italic', 'italic')), markedTable],
      finalHTML,
    );
  });

  await run('D1', async (t) => {
    const { page } = t;
    const editor = page.locator('.tiptap');
    const a = '<p><strong>先頭</strong></p>',
      z = '<p>末尾</p>',
      list = '<ul><li><p>手順</p></li></ul>';
    const original = a + tableHTML + list + z;
    await t.apply(original);
    const grip = (n) =>
      page.getByRole('button', { name: n + '番目のブロックの段落を移動', exact: true });
    assert.equal(await page.locator('.grip').count(), 2);
    async function startDrag(from, target, after) {
      await editor.scrollIntoViewIfNeeded();
      const h = await grip(from).boundingBox(),
        b = await target.boundingBox();
      await page.mouse.move(h.x + h.width / 2, h.y + h.height / 2);
      await page.mouse.down();
      await page.mouse.move(b.x + b.width / 2, b.y + (after ? 0.85 : 0.15) * b.height, {
        steps: 10,
      });
      await page.locator('.drop-line').waitFor();
    }
    await startDrag(1, editor.locator(':scope > p').last(), true);
    const image = engine + '-paragraph-drag.png';
    await page.screenshot({ path: path.join(out, image), fullPage: true });
    await page.mouse.up();
    const moved = tableHTML + list + z + a;
    assert.equal(await t.html(), moved);
    await t.button('元に戻す').click();
    assert.equal(await t.html(), original);
    await t.button('やり直す').click();
    assert.equal(await t.html(), moved);
    await startDrag(4, editor.locator(':scope > table'), false);
    await page.keyboard.press('Escape');
    await page.mouse.up();
    assert.equal(await t.html(), moved);
    await startDrag(4, editor.locator(':scope > table'), false);
    await page.mouse.up();
    assert.equal(await t.html(), original);
    await grip(1).focus();
    await page.keyboard.press('Enter');
    const down = t.button('段落を下へ移動');
    await page.keyboard.press(
      engine === 'webkit' && process.platform === 'darwin' ? 'Alt+Tab' : 'Tab',
    );
    assert.ok(await down.evaluate((el) => el === document.activeElement));
    await page.keyboard.press('Enter');
    const expected = tableHTML + a + list + z;
    assert.equal(await t.html(), expected);
    assert.match(await t.status(), /保存 0 回 · レビュー 0 回/);
    t.evidence.observations.push({
      pointerDown: moved,
      pointerUp: original,
      cancelPreserved: moved,
      keyboard: expected,
      screenshot: image,
    });
    await roundTrip(
      t,
      [
        table,
        para(txt('先頭', 'bold')),
        { type: 'bulletList', content: [{ type: 'listItem', content: [para(txt('手順'))] }] },
        para(txt('末尾')),
      ],
      expected,
    );
  });
}
