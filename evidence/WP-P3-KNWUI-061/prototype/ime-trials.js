const text = (value) => ({ type: 'text', text: value });
const p = (value) => ({ type: 'paragraph', ...(value ? { content: [text(value)] } : {}) });
const list = (...values) => ({
  type: 'orderedList',
  content: values.map((v) => ({ type: 'listItem', content: [p(v)] })),
});
const heading = { type: 'heading', attrs: { level: 2 }, content: [text('設定')] };
const documentOf = (...content) => ({ type: 'doc', content });
export const cases = {
  I1: {
    name: '確定と続け入力',
    seed: documentOf(p('前後')),
    expectedHTML: '<p>前変更済後</p>',
    steps:
      '「前｜後」の位置で「へんこう」を入力し、「変更」を選んでReturnで確定します。続けて「済」を入力・確定してください。',
    check: '本文が「前変更済後」の1段落になり、改段落・保存・レビューが発生しない。',
  },
  I2: {
    name: '候補変更と取消',
    seed: documentOf(list('手順')),
    expectedHTML: '<ol><li><p>手順確認</p></li></ol>',
    steps:
      '「手順」の末尾で「かくにん」と入力して候補を切り替えます。Escなどで未確定の読みをすべて取り消し、「手順」だけに戻ったことを確認します。同じ位置で再入力し「確認」を確定してください。',
    check:
      '取消後は「手順」、確定後は「手順確認」。どちらもリスト1項目で、余分な文字・送信がない。',
  },
  I3: {
    name: '置換・Undo・Redo・再読込',
    seed: documentOf(heading, list('開く', '前旧後')),
    expectedHTML: '<h2>設定</h2><ol><li><p>開く</p></li><li><p>前更新後</p></li></ol>',
    steps:
      '選択された「旧」に「こうしん」と入力し「更新」を確定します。「元に戻す」で「前旧後」まで戻し、「やり直す」で「前更新後」に戻します。「下書きを保存」を1回押し、「保存済み」を確認して⌘Rで再読込してください。',
    check:
      '見出しと1項目目が保たれ、2項目目だけが置換・復元される。再読込後も「前更新後」、保存1回、レビュー0回。',
  },
  I4: {
    name: '変換中の表示切替と適用',
    seed: documentOf(p('前後')),
    expectedHTML: '<p>前変更後</p>',
    steps:
      '「前｜後」で「へんこう」から「変更」の候補を出し、Returnを押さずに「HTMLソース」をクリックします。切替が保留されたか、OSが先に確定して「変更」が1回入ったかを観察します。その後「後半の新規下書きへ」を押してください。',
    second:
      'HTMLソースの「前｜後」で「へんこう」から「変更」の候補を出し、Returnを押さずに「適用」をクリックします。保留された場合はIMEで確定してからもう一度「適用」を押してください。',
    check:
      '未確定の読みを適用せず、確定文字が重複しない。後半の結果は「前変更後」1段落。保存・レビュー0回。',
  },
  I5: {
    name: 'IME確定とスラッシュコマンド',
    seed: documentOf(p()),
    expectedHTML: '<ol><li><p>確認</p></li></ol>',
    steps:
      '段落先頭で半角 / を入力し、日本語の「てじゅん」を「手順」に変換します。最初のReturnで「/手順」の段落とメニューが残ることを確認し、次のReturnで「番号付き手順」を選びます。そのまま「確認」を入力・確定してください。',
    check:
      '最初のReturnは文字確定のみ。次のReturnでリストが1件だけでき、「確認」と続けて書ける。保存・レビュー0回。',
  },
};
const prefix = 'solvi-ime-mac-safari-v1/';
export const slots = Object.keys(cases).flatMap((id) => [1, 2, 3].map((round) => ({ id, round })));
export function readTrial(token) {
  return JSON.parse(localStorage.getItem(prefix + token) || 'null');
}
export function writeTrial(row) {
  localStorage.setItem(prefix + row.token, JSON.stringify(row));
}
export function records() {
  return Object.keys(localStorage)
    .filter((k) => k.startsWith(prefix))
    .map((k) => readTrial(k.slice(prefix.length)))
    .sort((a, b) => a.started.localeCompare(b.started));
}
export function trialURL(row, phase = 'visual') {
  return (
    '/?' + new URLSearchParams({ ime: row.token, draft: row.token + '-' + phase, phase }).toString()
  );
}
export function begin(id, round, inputMethod, movie) {
  const row = {
    token: crypto.randomUUID(),
    id,
    round,
    started: new Date().toISOString(),
    inputMethod,
    environment: {
      os: 'macOS 27.2.1 (26B131)',
      bundledJapaneseIME: '6.3',
      targetSafari: '27.2 (22625.2.8.11.9)',
      userAgent: navigator.userAgent,
    },
    movie,
    expected: cases[id].check,
    expectedHTML: cases[id].expectedHTML,
    notes: '',
    status: '試行中',
    snapshots: [],
  };
  writeTrial(row);
  return row;
}
export function exportSheet() {
  const attempts = records();
  const sheet = {
    exported: new Date().toISOString(),
    slots: slots.map((s) => ({
      ...s,
      attempts: attempts.filter((r) => r.id === s.id && r.round === s.round),
    })),
  };
  const a = document.createElement('a');
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(sheet, null, 2) + '\n'], { type: 'application/json' }),
  );
  a.href = url;
  a.download = 'Safari-IME-' + new Date().toISOString().replaceAll(':', '-') + '.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 3000);
}
