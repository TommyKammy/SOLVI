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
// Scroll the target after taking pointer capture so long articles can be exercised.
async function startDrag(page, handle, target, after) {
  await handle.scrollIntoViewIfNeeded();
  const h = await handle.boundingBox();
  const x = h.x + h.width / 2,
    y = h.y + h.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 6, y, { steps: 2 });
  await target.scrollIntoViewIfNeeded();
  const b = await target.boundingBox();
  await page.mouse.move(b.x + b.width / 2, b.y + (after ? 0.85 : 0.15) * b.height, { steps: 10 });
  await page.locator('.drop-line').waitFor();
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
    assert.equal(await page.locator('.grip').count(), 4);
    await startDrag(page, grip(1), editor.locator(':scope > p').last(), true);
    const image = engine + '-paragraph-drag.png';
    await page.screenshot({ path: path.join(out, image), fullPage: true });
    await page.mouse.up();
    const moved = tableHTML + list + z + a;
    assert.equal(await t.html(), moved);
    await t.button('元に戻す').click();
    assert.equal(await t.html(), original);
    await t.button('やり直す').click();
    assert.equal(await t.html(), moved);
    await startDrag(page, grip(4), editor.locator(':scope > table'), false);
    await page.keyboard.press('Escape');
    await page.mouse.up();
    assert.equal(await t.html(), moved);
    await startDrag(page, grip(4), editor.locator(':scope > table'), false);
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

  await run('D2', async (t) => {
    const { page } = t;
    const editor = page.locator('.tiptap');
    const item = (...children) => ({ type: 'listItem', content: children });
    const ul = (...items) => ({ type: 'bulletList', content: items });
    const row = (type, ...paragraphs) => ({
      type: 'tableRow',
      content: paragraphs.map((p) => ({ type, content: [p] })),
    });
    const blocks = [
      ['段落', 'p', '<p>本文</p>', para(txt('本文'))],
      [
        '見出し2',
        'h2',
        '<h2>章</h2>',
        { type: 'heading', attrs: { level: 2 }, content: [txt('章')] },
      ],
      [
        '見出し3',
        'h3',
        '<h3>節</h3>',
        { type: 'heading', attrs: { level: 3 }, content: [txt('節')] },
      ],
      [
        '箇条書き',
        'ul',
        '<ul><li><p>甲</p></li><li><p>乙</p></li></ul>',
        ul(item(para(txt('甲'))), item(para(txt('乙')))),
      ],
      [
        '番号付き手順',
        'ol',
        '<ol><li><p>親</p><ul><li><p><em>子</em></p></li></ul></li></ol>',
        {
          type: 'orderedList',
          attrs: { start: 1, type: null },
          content: [item(para(txt('親')), ul(item(para(txt('子', 'italic')))))],
        },
      ],
      [
        'コードブロック',
        'pre',
        '<pre><code>  &lt;例&gt;\n    完了</code></pre>',
        {
          type: 'codeBlock',
          attrs: { language: null },
          content: [txt('  <例>\n    完了')],
        },
      ],
      [
        '表',
        'table',
        '<table><tbody><tr><th scope="col"><p>項目</p></th><th scope="col"><p>担当</p></th></tr><tr><td><p><strong>点検</strong></p></td><td><p></p></td></tr></tbody></table>',
        {
          type: 'table',
          content: [
            row('tableHeader', para(txt('項目')), para(txt('担当'))),
            row('tableCell', para(txt('点検', 'bold')), { type: 'paragraph' }),
          ],
        },
      ],
    ];
    const order = [...blocks];
    const html = () => order.map((b) => b[2]).join('');
    const grip = (i) => t.button(i + 1 + '番目のブロックの' + order[i][0] + 'を移動');
    await t.apply(html());
    await page.setViewportSize({ width: 375, height: 900 });
    assert.equal(await page.locator('.grip').count(), blocks.length);
    for (let n = 1; n < blocks.length; n++) {
      const last = order.length - 1;
      await startDrag(page, grip(last), editor.locator(':scope > ' + order[0][1]), false);
      if (n === 1) {
        const image = engine + '-table-block-drag.png';
        await page.screenshot({ path: path.join(out, image), fullPage: true });
        t.evidence.observations.push({ screenshot: image, width: 375 });
      }
      await page.mouse.up();
      const moved = order.pop();
      order.unshift(moved);
      assert.equal(await t.html(), html());
      assert.deepEqual(
        (await t.getDoc()).content,
        order.map((b) => b[3]),
      );
      const caretInside = await editor
        .locator(':scope > ' + moved[1])
        .evaluate(
          (el) =>
            el.contains(getSelection().anchorNode) &&
            el.closest('[contenteditable]') === document.activeElement,
        );
      assert.ok(caretInside, moved[0]);
      t.evidence.observations.push({
        dragged: moved[0],
        order: order.map((b) => b[0]),
        caretInside,
      });
    }

    // Move the table back down through the same accessible actions used by a pointer.
    const tableIndex = order.findIndex((b) => b[1] === 'table');
    const before = html();
    await grip(tableIndex).focus();
    await page.keyboard.press('Enter');
    const down = t.button('表を下へ移動');
    await down.focus();
    await page.keyboard.press('Enter');
    order.push(...order.splice(tableIndex, 1));
    assert.equal(await t.html(), html());
    await t.button('元に戻す').click();
    assert.equal(await t.html(), before);
    await t.button('やり直す').click();
    assert.equal(await t.html(), html());
    await startDrag(page, grip(order.length - 1), editor.locator(':scope > h2'), false);
    await page.keyboard.press('Escape');
    await page.mouse.up();
    assert.equal(await t.html(), html());
    assert.match(await t.status(), /保存 0 回 · レビュー 0 回/);
    await page.addScriptTag({ path: require.resolve('axe-core/axe.min.js') });
    const violations = await page.evaluate(async () =>
      (await axe.run(document)).violations.map((v) => v.id),
    );
    assert.deepEqual(violations, []);
    t.evidence.observations.push({ keyboardMoved: '表', undoRedo: true, cancel: true, violations });
    await roundTrip(
      t,
      order.map((b) => b[3]),
      html(),
    );
  });
}
