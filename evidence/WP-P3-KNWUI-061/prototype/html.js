import { parseFragment } from 'parse5';
import { DOMParser, DOMSerializer } from '@tiptap/pm/model';
import { schema, allowedURL, validateDoc } from './schema';

const tags = new Set('p br h2 h3 strong b em i ol ul li pre code a'.split(' '));
const alias = { b: 'strong', i: 'em' };
export function serialize(doc) {
  const host = document.createElement('div');
  host.append(DOMSerializer.fromSchema(schema).serializeFragment(schema.nodeFromJSON(doc).content));
  return host.innerHTML;
}

// Build detached nodes from allowlisted parser tokens. Check consumed source spans
// so that parser repairs cannot silently remove markup from the author's input.
function readSource(source) {
  if (source.length > 160000) throw Error('ソースの容量を超えています');
  const root = parseFragment(source, {
    sourceCodeLocationInfo: true,
    onParseError(e) {
      throw Error(e.startLine + '行' + e.startCol + '列：HTMLの構文が不正です');
    },
  });
  const container = document.createElement('div');
  function append(parent, children, start, end, depth) {
    let offset = start;
    for (const child of children) {
      const loc = child.sourceCodeLocation;
      const fail = (msg) => {
        throw Error((loc?.startLine ?? 1) + '行' + (loc?.startCol ?? 1) + '列：' + msg);
      };
      if (!loc || loc.startOffset !== offset || depth > 32)
        fail('HTMLの入れ子または要素境界が不正です');
      offset = loc.endOffset;
      if (child.nodeName === '#text') {
        parent.append(child.value);
        continue;
      }
      if (!tags.has(child.tagName)) fail('未対応の要素 ' + child.nodeName);
      const el = document.createElement(alias[child.tagName] ?? child.tagName);
      for (const attr of child.attrs) {
        if (child.tagName !== 'a' || attr.name !== 'href') fail('未対応の属性 ' + attr.name);
        if (!allowedURL(attr.value)) fail('絶対HTTPSリンクを指定してください');
        el.setAttribute('href', attr.value);
      }
      if (child.tagName === 'a' && !el.hasAttribute('href')) fail('リンク先が必要です');
      if (child.tagName !== 'br') {
        if (!loc.endTag) fail('終了タグが必要です');
        append(el, child.childNodes, loc.startTag.endOffset, loc.endTag.startOffset, depth + 1);
      }
      parent.append(el);
    }
    if (offset !== end) throw Error('文字位置 ' + (offset + 1) + '：HTMLが暗黙に補正されました');
  }
  append(container, root.childNodes, 0, source.length, 0);
  return container;
}
export function importHTML(source) {
  const dom = readSource(source);
  // Formatting whitespace between blocks has no article meaning.
  for (const parent of [dom, ...dom.querySelectorAll('ol,ul,li')]) {
    for (const n of [...parent.childNodes])
      if (n.nodeType === 3 && !n.textContent.trim()) n.remove();
  }
  const doc = validateDoc(
    DOMParser.fromSchema(schema).parse(dom, { preserveWhitespace: true }).toJSON(),
  );
  if (serialize(doc) !== dom.innerHTML)
    throw Error(
      '本文構造または書式が変わるため適用できません。段落・リストの入れ子を確認してください',
    );
  return doc;
}
