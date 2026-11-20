'use client';
import { useEffect, useRef, useState } from 'react';
import { cases, readTrial, trialURL, writeTrial } from './ime-trials';

export function TrialInstructions({ trial, phase, editor, enterSource, sourceField }) {
  const c = cases[trial.id];
  function position() {
    if (phase === 'source') {
      enterSource();
      requestAnimationFrame(() => {
        const el = sourceField.current;
        if (el) {
          const pos = el.value.indexOf('前後');
          el.focus();
          if (pos >= 0) el.setSelectionRange(pos + 1, pos + 1);
        }
      });
      return;
    }
    let target = 1;
    editor.state.doc.descendants((node, pos) => {
      if (!node.isText) return;
      if (node.text === '前後') target = pos + 1;
      if (node.text === '手順') target = pos + 2;
      if (node.text === '前旧後') target = { from: pos + 1, to: pos + 2 };
    });
    editor.chain().focus().setTextSelection(target).run();
  }
  return (
    <aside aria-label="今回の試行">
      <h2>
        {trial.id} · {trial.round}/3回目　{c.name}
        {trial.id === 'I4' ? (phase === 'source' ? '（後半）' : '（前半）') : ''}
      </h2>
      <p>{phase === 'source' ? c.second : c.steps}</p>
      <p>
        <strong>確認点　</strong>
        {c.check}
      </p>
      <button type="button" onClick={position}>
        入力位置を準備
      </button>{' '}
      <a href="#ime-record">試行の記録へ</a>
    </aside>
  );
}

export function TrialRecord({ trial, phase, doc, source, saves, reviews, pending }) {
  const [note, setNote] = useState(trial.notes),
    [movie, setMovie] = useState(trial.movie),
    [verdict, setVerdict] = useState(''),
    [error, setError] = useState('');
  const visit = useRef(null),
    failed = useRef(false);
  const c = cases[trial.id];
  function update(fn, capturing = false) {
    try {
      const row = readTrial(trial.token);
      if (!row || row.finished)
        throw Error('この試行は終了済みか、記録を読み込めません。記録票で確認してください。');
      fn(row);
      writeTrial(row);
      return true;
    } catch (e) {
      if (capturing) failed.current = true;
      setError(e.message);
      return false;
    }
  }
  function snapshot() {
    return {
      time: new Date().toISOString(),
      visit: visit.current,
      phase,
      doc,
      preview: document.querySelector('article[aria-label="公開プレビュー"]').innerHTML,
      source,
      saves,
      reviews,
      width: window.innerWidth,
    };
  }
  useEffect(() => {
    visit.current ??= crypto.randomUUID();
    const current = snapshot();
    update((row) => {
      row.phase = phase;
      const prior = row.snapshots.at(-1);
      if (
        !prior ||
        JSON.stringify({ ...prior, time: null }) !== JSON.stringify({ ...current, time: null })
      )
        row.snapshots.push(current);
    }, true);
  }, [doc, source, saves, reviews, phase, trial.token]);
  function second() {
    if (
      update((row) => {
        row.firstPhase = snapshot();
        row.phase = 'source';
      })
    )
      location.assign(trialURL(trial, 'source'));
  }
  function finish() {
    if (!verdict) {
      setError('実際に観察した結果を選んでください。');
      return;
    }
    const ok = update((row) => {
      const final = snapshot();
      if (verdict === '合格') {
        if (failed.current)
          throw Error('記録に失敗した試行です。保留または不合格を選び、再試行してください。');
        if (!movie.trim() || !note.trim())
          throw Error(
            '合格記録には録画の識別名と、候補・確定時に実際に見た結果を入力してください。',
          );
        if (
          final.preview !== c.expectedHTML ||
          final.source !== null ||
          final.reviews !== 0 ||
          final.saves !== (trial.id === 'I3' ? 1 : 0) ||
          row.snapshots.some((s) => s.reviews > 0 || (trial.id !== 'I3' && s.saves > 0))
        )
          throw Error(
            '本文・表示モード・操作回数が期待値と異なります。操作を続けるか、不合格・保留で記録できます。',
          );
        if (
          trial.id === 'I3' &&
          !row.snapshots.some((s) => s.saves === 1 && s.visit !== final.visit)
        )
          throw Error('保存後に⌘Rで再読込して本文を確認してください。');
        if (trial.id === 'I4' && (!row.firstPhase || phase !== 'source'))
          throw Error('I4は後半の新規下書きでも変換と適用を確認してください。');
      }
      Object.assign(row, {
        status: verdict,
        finished: new Date().toISOString(),
        final,
        notes: note,
        movie,
      });
    });
    if (ok) location.assign('/ime');
  }
  return (
    <section id="ime-record">
      <h2>試行の記録</h2>
      <p>
        本文・ソース・プレビュー・保存／レビュー回数を自動で記録します。候補ウインドウで見た動きは観察メモに残してください。
      </p>
      <label>
        観察メモ{' '}
        <textarea
          rows={2}
          value={note}
          onChange={(e) => {
            setNote(e.target.value);
            update((row) => {
              row.notes = e.target.value;
            });
          }}
        />
      </label>
      <label>
        録画の識別名{' '}
        <input
          value={movie}
          onChange={(e) => {
            setMovie(e.target.value);
            update((row) => {
              row.movie = e.target.value;
            });
          }}
        />
      </label>
      {trial.id === 'I4' && phase === 'visual' && (
        <p>
          <button type="button" onClick={second}>
            後半の新規下書きへ
          </button>
        </p>
      )}
      <label>
        {' '}
        この試行の判定{' '}
        <select value={verdict} onChange={(e) => setVerdict(e.target.value)}>
          <option value="">選択してください</option>
          {['合格', '不合格', '保留'].map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
      </label>
      <p>
        <button type="button" disabled={pending} onClick={finish}>
          記録して一覧へ
        </button>
        　<a href="/ime">中断して一覧へ（再試行）</a>
      </p>
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
