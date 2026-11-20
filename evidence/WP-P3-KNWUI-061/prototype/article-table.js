import { Node } from '@tiptap/core';
import { TextSelection } from '@tiptap/pm/state';

function cell(name, tag) {
  return Node.create({
    name,
    content: 'paragraph+',
    isolating: true,
    parseHTML: () => [{ tag }],
    renderHTML: () => (tag === 'th' ? ['th', { scope: 'col' }, 0] : ['td', 0]),
  });
}

export const articleTableNodes = [
  Node.create({
    name: 'table',
    priority: 90,
    group: 'block',
    content: 'tableRow+',
    isolating: true,
    parseHTML: () => [{ tag: 'table' }],
    renderHTML: () => ['table', ['tbody', 0]],
  }),
  Node.create({
    name: 'tableRow',
    content: '(tableHeader | tableCell)+',
    parseHTML: () => [{ tag: 'tr' }],
    renderHTML: () => ['tr', 0],
  }),
  cell('tableHeader', 'th'),
  cell('tableCell', 'td'),
];

export function insertArticleTable({ tr, dispatch }) {
  const { $from } = tr.selection;
  if ($from.depth !== 1 || $from.parent.type.name !== 'paragraph') return false;
  if (!dispatch) return true;

  const { nodes } = tr.doc.type.schema;
  const makeHeader = (label) =>
    nodes.tableHeader.create(null, nodes.paragraph.create(null, tr.doc.type.schema.text(label)));
  const makeBodyRow = () =>
    nodes.tableRow.create(null, [nodes.tableCell.createAndFill(), nodes.tableCell.createAndFill()]);
  const table = nodes.table.create(null, [
    nodes.tableRow.create(null, [makeHeader('列1'), makeHeader('列2')]),
    makeBodyRow(),
    makeBodyRow(),
  ]);

  // Keep the original paragraph (and any suffix after the slash query) below the table.
  const start = $from.before();
  tr.insert(start, table);
  const first = TextSelection.near(tr.doc.resolve(start + 1));
  tr.setSelection(TextSelection.create(tr.doc, first.from, first.$from.end()));
  return true;
}
