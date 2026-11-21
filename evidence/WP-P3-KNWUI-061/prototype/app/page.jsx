'use client';
import { useEffect, useRef, useState } from 'react';
import { EditorContent, useEditor } from '@tiptap/react';
import { DOMSerializer, Slice } from '@tiptap/pm/model';
import { extensions, schema, validateDoc } from '../schema';
import { slashCommands, deferToIME } from '../slash-commands';
import { cases, readTrial } from '../ime-trials';
import { TrialInstructions, TrialRecord } from '../ime-panel';
import { ActionButton } from '../icon';
import { SelectionMenu } from '../selection-menu';
import { ParagraphHandles } from '../paragraph-handles';
import { InsertTableButton, TableControls } from '../table-controls';
import { importHTML } from '../html';

const para = (text) =>
  text ? { type: 'paragraph', content: [{ type: 'text', text }] } : { type: 'paragraph' };
const blank = { type: 'doc', content: [para()] };
const template = {
  type: 'doc',
  content: ['対象者', '手順', '完了確認'].flatMap((text) => [
    { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text }] },
    para(),
  ]),
};
function Preview({ doc }) {
  const ref = useRef(null);
  useEffect(() => {
    ref.current.replaceChildren(
      DOMSerializer.fromSchema(schema).serializeFragment(schema.nodeFromJSON(doc).content),
    );
  }, [doc]);
  return <article ref={ref} aria-label="公開プレビュー" />;
}
export default function Page() {
  const [doc, setDoc] = useState(blank),
    [saved, setSaved] = useState(null);
  const [source, setSource] = useState(null),
    [error, setError] = useState(''),
    [pending, setPending] = useState(false);
  const [saves, setSaves] = useState(0),
    [reviews, setReviews] = useState(0);
  const [trial, setTrial] = useState(null),
    [phase, setPhase] = useState('visual');
  const [ready, setReady] = useState(false);
  const composing = useRef(false),
    busy = useRef(false),
    key = useRef(null),
    sourceField = useRef(null);
  const editor = useEditor({
    extensions: [...extensions, slashCommands],
    immediatelyRender: false,
    content: blank,
    editorProps: {
      attributes: {
        role: 'textbox',
        'aria-label': '記事本文',
        'aria-multiline': 'true',
        'aria-describedby': 'slash-hint',
      },
      handleDOMEvents: {
        // Leave the native candidate window in charge of its navigation and confirming Enter.
        keydown: deferToIME,
        drop: (_view, event) => {
          event.preventDefault();
          return true;
        },
        paste: (view, event) => {
          event.preventDefault();
          try {
            const html = event.clipboardData.getData('text/html');
            if (html)
              view.dispatch(
                view.state.tr.replaceSelection(
                  Slice.maxOpen(view.state.schema.nodeFromJSON(importHTML(html)).content),
                ),
              );
            else view.dispatch(view.state.tr.insertText(event.clipboardData.getData('text/plain')));
            setError('');
          } catch (e) {
            setError(e.message);
          }
          return true;
        },
      },
    },
    onUpdate: ({ editor }) => setDoc(editor.getJSON()),
  });
  function reset(id, body, record = null) {
    const normalized = validateDoc(body);
    key.current = 'solvi-spike-' + id;
    // Loading the starting document must not become part of the operator's undo history.
    editor
      .chain()
      .setMeta('addToHistory', false)
      .setContent(normalized, { errorOnInvalidContent: true })
      .run();
    setDoc(normalized);
    setSaved(JSON.stringify(normalized));
    setSaves(record?.saves ?? 0);
    setReviews(0);
    setSource(null);
    setError('');
  }
  useEffect(() => {
    if (!editor) return;
    const url = new URL(location.href);
    const id = url.searchParams.get('draft') ?? crypto.randomUUID();
    url.searchParams.set('draft', id);
    history.replaceState(null, '', url);
    try {
      const record = JSON.parse(localStorage.getItem('solvi-spike-' + id) ?? 'null');
      const seed = url.searchParams.get('seed');
      const initial =
        seed === 'template'
          ? template
          : seed === 'legacy'
            ? { type: 'doc', content: [para('入力値は <設定値>')] }
            : blank;
      const token = url.searchParams.get('ime');
      const entry = token ? readTrial(token) : null;
      const stage = url.searchParams.get('phase') === 'source' ? 'source' : 'visual';
      if (token && (!entry || entry.finished || id !== entry.token + '-' + stage)) {
        location.replace('/ime');
        return;
      }
      setTrial(entry);
      setPhase(stage);
      reset(id, record?.doc ?? (entry ? cases[entry.id].seed : initial), record);
      setReady(true);
    } catch {
      setError('下書きの読込に失敗しました');
    }
  }, [editor]);
  function create(seed) {
    const url = new URL(location.href);
    url.searchParams.set('draft', crypto.randomUUID());
    url.searchParams.set('seed', seed);
    location.assign(url); // Each draft gets a fresh editor and undo history.
  }
  function apply() {
    if (composing.current || busy.current) return;
    try {
      const next = importHTML(source);
      editor.commands.setContent(next, { errorOnInvalidContent: true });
      setSource(null);
      setError('');
    } catch (e) {
      setError(e.message);
      sourceField.current?.focus();
    }
  }
  async function save(e) {
    e.preventDefault();
    if (source !== null || composing.current || busy.current || !ready) return;
    busy.current = true;
    setPending(true);
    editor.setEditable(false);
    try {
      const response = await fetch('/api/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editor.getJSON()),
      });
      const result = await response.json();
      if (!response.ok) throw Error(result.error);
      localStorage.setItem(key.current, JSON.stringify({ doc: result.doc, saves: saves + 1 }));
      setSaved(JSON.stringify(result.doc));
      setSaves(saves + 1);
      setError('');
    } catch (e) {
      setError(e.message);
    } finally {
      busy.current = false;
      setPending(false);
      editor.setEditable(true);
    }
  }
  const dirty = JSON.stringify(doc) !== saved;
  const blocked = !ready || pending;
  return (
    <>
      <h1>記事の下書き</h1>
      {ready && trial && (
        <TrialInstructions
          trial={trial}
          phase={phase}
          editor={editor}
          enterSource={() => setSource(editor.getHTML())}
          sourceField={sourceField}
        />
      )}
      <form
        onSubmit={save}
        onCompositionStart={() => {
          composing.current = true;
        }}
        onCompositionEnd={() => {
          composing.current = false;
        }}
      >
        <fieldset disabled={blocked}>
          <legend>記事編集</legend>
          <div className="actions" hidden={!!trial}>
            <ActionButton
              icon="template"
              label="手順テンプレートから新規作成"
              showLabel
              disabled={source !== null || dirty}
              onClick={() => create('template')}
            />
            <ActionButton
              icon="legacy"
              label="旧本文から新規作成"
              showLabel
              disabled={source !== null || dirty}
              onClick={() => create('legacy')}
            />
          </div>
          <section hidden={source !== null}>
            <h2>ビジュアル編集</h2>
            <div className="actions">
              <ActionButton
                icon="h2"
                label="見出し2"
                onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
              />
              <ActionButton
                icon="ordered"
                label="番号付き手順"
                onClick={() => editor.chain().focus().toggleOrderedList().run()}
              />
              <ActionButton
                icon="bold"
                label="太字"
                onClick={() => editor.chain().focus().toggleBold().run()}
              />
              {editor && <InsertTableButton editor={editor} />}
              <ActionButton
                icon="undo"
                label="元に戻す"
                onClick={() => editor.chain().focus().undo().run()}
              />
              <ActionButton
                icon="redo"
                label="やり直す"
                onClick={() => editor.chain().focus().redo().run()}
              />
              <ActionButton
                icon="source"
                label="HTMLソース"
                onClick={() => {
                  if (!composing.current) {
                    setSource(editor.getHTML());
                    setError('');
                  }
                }}
              />
            </div>
            <p id="slash-hint">段落の先頭で / を入力すると、見出し・手順・表などを選べます。</p>
            <div className="editor-surface">
              {editor && ready && !pending && source === null && (
                <ParagraphHandles editor={editor} />
              )}
              <EditorContent editor={editor} />
              {editor && ready && !pending && source === null && <SelectionMenu editor={editor} />}
            </div>
            {editor && <TableControls editor={editor} />}
          </section>
          {source !== null && (
            <section>
              <label htmlFor="source">HTMLソース</label>
              <textarea
                ref={sourceField}
                id="source"
                value={source}
                aria-describedby={error ? 'error' : undefined}
                onChange={(e) => {
                  setSource(e.target.value);
                  setError('');
                }}
              />
              <div className="actions">
                <ActionButton icon="apply" label="適用" showLabel onClick={apply} />
                <ActionButton
                  icon="cancel"
                  label="取消"
                  showLabel
                  onClick={() => {
                    if (!composing.current) {
                      setSource(null);
                      setError('');
                    }
                  }}
                />
              </div>
            </section>
          )}
          {error && (
            <p role="alert" id="error">
              {error}
            </p>
          )}
          <div className="actions">
            <ActionButton
              icon="save"
              label="下書きを保存"
              showLabel
              disabled={source !== null}
              type="submit"
            />
            <ActionButton
              icon="review"
              label="レビューを試す"
              showLabel
              disabled={source !== null || dirty || saves === 0}
              onClick={() => setReviews(reviews + 1)}
            />
          </div>
        </fieldset>
      </form>
      <p role="status">
        {source !== null ? 'ソース編集中' : dirty ? '未保存' : saves ? '保存済み' : '新規下書き'} ·
        保存 {saves} 回 · レビュー {reviews} 回
      </p>
      <h2>公開プレビュー</h2>
      <Preview doc={doc} />
      {ready && trial && (
        <TrialRecord
          trial={trial}
          phase={phase}
          doc={doc}
          source={source}
          saves={saves}
          reviews={reviews}
          pending={pending}
        />
      )}
      <details>
        <summary>検証用の文書データ</summary>
        <pre id="document-json">{JSON.stringify(doc, null, 2)}</pre>
      </details>
    </>
  );
}
