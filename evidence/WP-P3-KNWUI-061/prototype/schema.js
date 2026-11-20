import { getSchema } from '@tiptap/core';
import { articleTableNodes } from './article-table';
import StarterKit from '@tiptap/starter-kit';

export function allowedURL(href) {
  if (typeof href !== 'string' || !/^https:\/\//i.test(href) || /[\s\\]/.test(href)) return false;
  return URL.canParse(href) && new URL(href).protocol === 'https:';
}
export const extensions = [
  ...articleTableNodes,
  StarterKit.configure({
    heading: { levels: [2, 3] },
    blockquote: false,
    strike: false,
    underline: false,
    horizontalRule: false,
    trailingNode: false,
    link: {
      autolink: false,
      linkOnPaste: false,
      openOnClick: false,
      isAllowedUri: allowedURL,
      HTMLAttributes: { target: null, rel: null, class: null },
    },
  }),
];
export const schema = getSchema(extensions);
const nodeAttrs = {
  heading: { level: [2, 3] },
  orderedList: { start: [1], type: [null] },
  codeBlock: { language: [null] },
};
const linkAttrs = { href: allowedURL, target: [null], rel: [null], class: [null], title: [null] };

function fields(value, keys) {
  if (
    !value ||
    typeof value !== 'object' ||
    Array.isArray(value) ||
    Object.keys(value).some((k) => !keys.includes(k))
  )
    throw Error('文書に許可されていない項目があります');
}
function attributes(attrs, rules) {
  fields(attrs, Object.keys(rules));
  for (const [key, value] of Object.entries(attrs)) {
    const rule = rules[key];
    if (!(Array.isArray(rule) ? rule.includes(value) : rule(value)))
      throw Error('属性またはリンク先が不正です');
  }
}
export function validateDoc(doc) {
  if (doc?.type !== 'doc' || JSON.stringify(doc).length > 160000)
    throw Error('本文の形式または容量が不正です');
  function check(n, depth) {
    fields(n, ['type', 'text', 'attrs', 'marks', 'content']);
    if (depth > 32 || !Object.hasOwn(schema.nodes, n.type)) throw Error('未対応の文書要素です');
    const isText = n.type === 'text';
    if (isText ? typeof n.text !== 'string' || n.content !== undefined : n.text !== undefined)
      throw Error('本文の構造が不正です');
    attributes(n.attrs ?? {}, Object.hasOwn(nodeAttrs, n.type) ? nodeAttrs[n.type] : {});
    if (n.type === 'heading' && ![2, 3].includes(n.attrs?.level))
      throw Error('見出しの階層が不正です');
    if (n.type === 'table') {
      const width = n.content?.[0]?.content?.length;
      if (!width || !n.content.every((row) => row.content?.length === width))
        throw Error('表の各行は同じ列数にしてください');
    }
    for (const m of n.marks ?? []) {
      fields(m, ['type', 'attrs']);
      if (!Object.hasOwn(schema.marks, m.type)) throw Error('未対応の書式です');
      attributes(m.attrs ?? {}, m.type === 'link' ? linkAttrs : {});
      if (m.type === 'link' && !allowedURL(m.attrs?.href))
        throw Error('HTTPSリンクを指定してください');
    }
    for (const child of n.content ?? []) check(child, depth + 1);
  }
  check(doc, 0);
  const parsed = schema.nodeFromJSON(doc);
  parsed.check();
  if (parsed.textContent.length > 20000) throw Error('本文は20,000文字までです');
  return parsed.toJSON();
}
