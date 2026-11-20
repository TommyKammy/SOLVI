// Exercise the recording harness in an ephemeral browser. Never import these rows as IME evidence.
import { webkit } from 'playwright';
import { strict as assert } from 'node:assert';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
const base = process.argv[2] ?? 'http://127.0.0.1:36161';
const b = await webkit.launch();
try {
  const page = await b.newPage({ locale: 'ja-JP' });
  page.setDefaultTimeout(7000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const board = base + '/ime';
  const button = (name) => page.getByRole('button', { name, exact: true });
  const preview = page.getByRole('article', { name: '公開プレビュー' });
  await page.goto(board);
  assert.equal(await page.getByRole('button', { name: /開始$/ }).count(), 15);
  await page.addScriptTag({ path: createRequire(import.meta.url).resolve('axe-core/axe.min.js') });
  assert.deepEqual(
    await page.evaluate(async () => (await window.axe.run()).violations.map((v) => v.id)),
    [],
  );
  await page.getByLabel('録画の識別名').fill('harness-QA');
  for (const id of ['I1', 'I2', 'I3', 'I4', 'I5']) {
    await button(id + ' 1回目 開始').click();
    await button('入力位置を準備').click();
    if (id === 'I1') await page.keyboard.insertText('変更済');
    if (id === 'I2') await page.keyboard.insertText('確認');
    if (id === 'I3') {
      assert.equal(await page.evaluate(() => getSelection().toString()), '旧');
      await page.keyboard.insertText('更新');
      await button('元に戻す').click();
      assert.match(await preview.innerText(), /前旧後/);
      await button('やり直す').click();
      await button('下書きを保存').click();
      await page.getByText(/^保存済み · 保存 1 回/).waitFor();
      await page.reload();
      await button('入力位置を準備').waitFor();
      assert.match(await preview.innerText(), /前更新後/);
    }
    if (id === 'I4') {
      await page.keyboard.insertText('変更');
      await button('HTMLソース').click();
      await page.getByLabel('観察メモ').fill('前半QA');
      await button('後半の新規下書きへ').click();
      await button('入力位置を準備').click();
      await page.waitForFunction(
        () =>
          document.activeElement?.id === 'source' && document.activeElement.selectionStart === 4,
      );
      await page.keyboard.insertText('変更');
      await button('適用').click();
      assert.equal(await preview.innerText(), '前変更後');
    }
    if (id === 'I5') {
      await page.keyboard.insertText('/手順');
      await page.getByRole('option', { name: '番号付き手順' }).waitFor();
      await page.keyboard.press('Enter');
      await page.keyboard.insertText('確認');
    }
    await page.getByLabel('観察メモ').fill('QA用の合成操作');
    await page.getByLabel('この試行の判定').selectOption('合格');
    await button('記録して一覧へ').click();
    try {
      await page.waitForURL(board);
    } catch {
      throw Error(
        id +
          ' ' +
          (await page.locator('#ime-record [role=alert]').allTextContents()) +
          ' / ' +
          (await preview.innerHTML()),
      );
    }
    console.log(id, 'fixture and recording OK');
  }
  const download = page.waitForEvent('download');
  await button('記録票をダウンロード').click();
  const sheet = JSON.parse(await readFile(await (await download).path(), 'utf8'));
  assert.equal(sheet.slots.length, 15);
  const attempts = sheet.slots.flatMap((s) => s.attempts);
  assert.equal(attempts.length, 5);
  assert.ok(attempts.every((a) => a.finished && a.final && a.status === '合格'));
  await button('I1 1回目 再試行').click();
  await button('入力位置を準備').waitFor();
  assert.equal(await preview.innerText(), '前後');
  assert.equal(await page.getByLabel('観察メモ').inputValue(), '');
  assert.deepEqual(errors, []);
  console.log('Export, fresh retry and empty-sheet axe OK. Manual runs: 0.');
} finally {
  await b.close();
}
