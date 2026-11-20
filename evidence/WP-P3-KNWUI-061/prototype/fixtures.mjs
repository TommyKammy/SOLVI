const text = (value, marks) => ({ type: 'text', text: value, ...(marks ? { marks } : {}) });
const node = (type, ...content) => ({ type, content });
const heading = (level, title) => ({ ...node('heading', text(title)), attrs: { level } });
const paragraph = (...children) => node('paragraph', ...children);
const step = (title, marks) => node('listItem', paragraph(text(title, marks)));
export const url = 'https://example.org/help?a=1&b=2';
export const code = '  入力 <設定値>\n  完了';
export const source =
  '<h2>設定</h2><h3>準備</h3><p><b>申請</b>と<i>確認</i>。<a href="https://example.org/help?a=1&amp;b=2">資料</a><br><code>値</code></p><ol><li><p>開く</p><ul><li><p>確認済み</p></li></ul></li><li><p>閉じる</p></li></ol><pre><code>  入力 &lt;設定値&gt;\n  完了</code></pre>';
export const canonical = source
  .replaceAll('<b>', '<strong>')
  .replaceAll('</b>', '</strong>')
  .replaceAll('<i>', '<em>')
  .replaceAll('</i>', '</em>');
export function expected(edited = false) {
  const link = {
    type: 'link',
    attrs: { href: edited ? url + '&c=3' : url, target: null, rel: null, class: null, title: null },
  };
  return node(
    'doc',
    heading(2, '設定'),
    heading(3, '準備'),
    paragraph(
      text('申請', [{ type: 'bold' }]),
      text('と'),
      text('確認', [{ type: 'italic' }]),
      text('。'),
      text('資料', [link]),
      { type: 'hardBreak' },
      text('値', [{ type: 'code' }]),
    ),
    {
      ...node(
        'orderedList',
        node('listItem', paragraph(text('開く')), node('bulletList', step('確認済み'))),
        ...(edited ? [step('点検')] : []),
        step('閉じる', edited ? [{ type: 'bold' }] : undefined),
      ),
      attrs: { start: 1, type: null },
    },
    { ...node('codeBlock', text(code)), attrs: { language: null } },
  );
}
