import assert from 'node:assert/strict';
import path from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);

export async function verifyTableEditing(run, { engine, out }) {
  await run('T3', async (t) => {
    const { page } = t;
    const editor = page.getByRole('textbox', { name: '記事本文' });
    const cell = (row, col) => editor.locator('tr').nth(row).locator('th,td').nth(col);
    async function typeAt(row, col, value) {
      await cell(row, col).click();
      await page.keyboard.insertText(value);
    }
    const edit = async (action) => {
      assert.equal(await t.sourceField.count(), 0);
      await t.button(action).click();
    };
    await editor.click();
    await page.keyboard.insertText('前文');
    await page.keyboard.press('Enter');
    await page.keyboard.type('/table');
    await page.getByRole('option', { name: '表', exact: true }).click();
    await page.keyboard.insertText('項目');
    await editor.locator(':scope > p').last().click();
    await page.keyboard.insertText('後文');
    await cell(1, 0).click();
    await t.button('太字').click();
    await page.keyboard.insertText('点検');
    await t.button('太字').click();
    await typeAt(1, 1, '原本');
    await typeAt(2, 0, '未着手');
    await typeAt(2, 1, '末尾');

    await cell(1, 0).click();
    await edit('下に行を追加');
    await page.keyboard.insertText('新行');
    await edit('上に行を追加');
    await page.keyboard.insertText('仮行');
    assert.equal(await cell(2, 0).innerText(), '仮行');
    assert.equal(await cell(3, 0).innerText(), '新行');
    await edit('行を削除');
    assert.equal(await cell(2, 0).innerText(), '新行');

    await cell(0, 1).click();
    await edit('左に列を追加');
    await page.keyboard.insertText('担当');
    await typeAt(1, 1, '受付');
    await edit('右に列を追加');
    await page.keyboard.insertText('仮列');
    assert.equal(await cell(1, 2).innerText(), '仮列');
    assert.equal(await cell(1, 3).innerText(), '原本');
    await edit('列を削除');
    const values = [
      ['項目', '担当', '列2'],
      ['点検', '受付', '原本'],
      ['新行', '', ''],
      ['未着手', '', '末尾'],
    ];
    const paragraph = (text, bold = false) =>
      text
        ? {
            type: 'paragraph',
            content: [{ type: 'text', text, ...(bold ? { marks: [{ type: 'bold' }] } : {}) }],
          }
        : { type: 'paragraph' };
    const expectedDoc = {
      type: 'doc',
      content: [
        paragraph('前文'),
        {
          type: 'table',
          content: values.map((row, r) => ({
            type: 'tableRow',
            content: row.map((value, c) => ({
              type: r === 0 ? 'tableHeader' : 'tableCell',
              content: [paragraph(value, r === 1 && c === 0)],
            })),
          })),
        },
        paragraph('後文'),
      ],
    };
    const expectedHTML =
      '<p>前文</p><table><tbody>' +
      values
        .map(
          (row, r) =>
            '<tr>' +
            row
              .map((value) =>
                r === 0
                  ? '<th scope="col"><p>' + value + '</p></th>'
                  : '<td><p>' + (value === '点検' ? '<strong>点検</strong>' : value) + '</p></td>',
              )
              .join('') +
            '</tr>',
        )
        .join('') +
      '</tbody></table><p>後文</p>';
    await t.snapshot('ビジュアルで行・列を編集', expectedDoc, expectedHTML);
    assert.match(await t.status(), /保存 0 回 · レビュー 0 回/);
    for (const width of [1440, 375]) {
      await page.setViewportSize({ width, height: 900 });
      const toolbar = page.getByRole('toolbar', { name: '表の編集' });
      assert.equal(await toolbar.getByRole('button').count(), 6);
      const fits = await toolbar.evaluate((el) =>
        [...el.querySelectorAll('button')].every(
          (b) =>
            b.getBoundingClientRect().left >= 0 && b.getBoundingClientRect().right <= innerWidth,
        ),
      );
      assert.ok(fits);
      await page.addScriptTag({ path: require.resolve('axe-core/axe.min.js') });
      const violations = await page.evaluate(async () =>
        (await axe.run(document)).violations.map((v) => v.id),
      );
      const screenshot = engine + '-' + width + '-table-edit.png';
      await page.screenshot({ path: path.join(out, screenshot), fullPage: true });
      t.evidence.observations.push({ width, fits, violations, screenshot });
      assert.deepEqual(violations, []);
    }
    for (let i = 1; i <= 3; i++) {
      assert.equal(await t.openSource(), expectedHTML);
      assert.equal(await page.getByRole('toolbar').count(), 0);
      await t.apply(expectedHTML);
      await t.snapshot('往復' + i, expectedDoc, expectedHTML);
    }
    await t.save();
    await page.reload();
    await t.ready();
    await t.snapshot('保存・再読込', expectedDoc, expectedHTML);
  });

  await run('T4', async (t) => {
    const { page } = t;
    const editor = page.getByRole('textbox', { name: '記事本文' });
    const table = (cells) =>
      '<table><tbody><tr>' +
      cells.map((s) => '<td><p>' + s + '</p></td>').join('') +
      '</tr></tbody></table>';
    const first = table(['別表']);
    const orig = first + '<p>間</p>' + table(['A', 'B']);
    await t.apply(orig);
    await editor.locator('td').last().click();
    await t.button('列を削除').click();
    const one = first + '<p>間</p>' + table(['A']);
    assert.equal(await t.html(), one);
    for (const label of ['行を削除', '列を削除']) {
      assert.ok(await t.button(label).isDisabled());
      await t.button(label).dispatchEvent('click');
      assert.equal(await t.html(), one);
    }
    await t.button('元に戻す').click();
    assert.equal(await t.html(), orig);
    await t.button('やり直す').click();
    assert.equal(await t.html(), one);
    await editor.locator(':scope > p').click();
    assert.equal(await page.getByRole('toolbar').count(), 0);
    const a = editor.locator('td').first();
    await a.click();
    await page.keyboard.press(
      engine === 'webkit' && process.platform === 'darwin' ? 'Alt+Tab' : 'Tab',
    );
    assert.equal(
      await page.evaluate(() =>
        document.activeElement.closest('[role=toolbar]')?.getAttribute('aria-label'),
      ),
      '表の編集',
    );
    await page.keyboard.press('Home');
    await page.keyboard.press('ArrowRight');
    assert.equal(await page.evaluate(() => document.activeElement.textContent), '下に行を追加');
    await page.keyboard.press('Enter');
    await page.keyboard.insertText('追加');
    const expected =
      first.replace('</tbody>', '<tr><td><p>追加</p></td></tr></tbody>') +
      '<p>間</p>' +
      table(['A']);
    assert.equal(await t.html(), expected);
    await t.button('元に戻す').click();
    assert.equal(await t.html(), expected.replace('追加', ''));
    await t.button('元に戻す').click();
    assert.equal(await t.html(), one);
    t.evidence.observations.push({
      separateTypingAndInsertUndo: true,
      original: orig,
      afterDelete: one,
      undoRedo: true,
      protectedLastRowColumn: true,
      keyboardResult: expected,
    });
  });
}
