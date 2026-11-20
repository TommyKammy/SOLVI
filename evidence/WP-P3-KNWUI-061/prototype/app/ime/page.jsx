'use client';
import { useEffect, useState } from 'react';
import { cases, slots, records, begin, trialURL, exportSheet } from '../../ime-trials';

export default function ImeSheet() {
  const [rows, setRows] = useState([]),
    [ime, setIme] = useState('macOS標準 日本語入力（ローマ字入力）'),
    [movie, setMovie] = useState(''),
    [error, setError] = useState('');
  useEffect(() => {
    function load() {
      try {
        setRows(records());
        const saved = JSON.parse(localStorage.getItem('solvi-ime-settings') || 'null');
        if (saved) {
          setIme(saved.ime);
          setMovie(saved.movie);
        }
      } catch {
        setError('このブラウザで記録票を読み込めません。通常のSafariウインドウで開いてください。');
      }
    }
    load();
    window.addEventListener('pageshow', load);
    return () => window.removeEventListener('pageshow', load);
  }, []);
  function start(s) {
    try {
      localStorage.setItem('solvi-ime-settings', JSON.stringify({ ime, movie }));
      location.assign(trialURL(begin(s.id, s.round, ime, movie)));
    } catch {
      setError(
        '記録票を保存できません。試行を開始する前にSafariのローカルストレージを確認してください。',
      );
    }
  }
  const complete = slots.filter((s) =>
    rows.some((r) => r.id === s.id && r.round === s.round && r.finished),
  ).length;
  return (
    <>
      <h1>Safari 日本語IME実機確認</h1>
      <p>記録済み {complete} / 15 枠。I1の1回目から、毎回新しい下書きで確認します。</p>
      <ol>
        <li>テスト用の日本語入力を「ひらがな」に切り替えます。</li>
        <li>
          ⇧⌘5で「選択部分を収録」を選び、Safariと変換候補が入る範囲を収録してください。15試行を1本にまとめられます。
        </li>
        <li>「開始」後に「入力位置を準備」を押します。項目ごとの手順と記録欄が開きます。</li>
      </ol>
      <label>
        使用する入力ソース <input value={ime} onChange={(e) => setIme(e.target.value)} />
      </label>{' '}
      <label>
        録画の識別名{' '}
        <input
          value={movie}
          placeholder="例 safari-ime-01"
          onChange={(e) => setMovie(e.target.value)}
        />
      </label>
      <p>録画はこの名前で保存してください。各試行の開始・終了時刻で映像を照合できます。</p>
      {error && <p role="alert">{error}</p>}
      <table>
        <caption>実機記録票</caption>
        <thead>
          <tr>
            <th>項目</th>
            <th>1回目</th>
            <th>2回目</th>
            <th>3回目</th>
          </tr>
        </thead>
        <tbody>
          {Object.entries(cases).map(([id, c]) => (
            <tr key={id}>
              <th scope="row">
                {id} {c.name}
              </th>
              {slots
                .filter((s) => s.id === id)
                .map((s) => {
                  const row = rows.filter((r) => r.id === id && r.round === s.round).at(-1);
                  return (
                    <td key={s.round}>
                      {row?.status ?? '未実施'}
                      <br />
                      <button
                        type="button"
                        aria-label={id + ' ' + s.round + '回目 ' + (row ? '再試行' : '開始')}
                        disabled={!ime.trim() || !!error}
                        onClick={() => start(s)}
                      >
                        {row ? '再試行' : '開始'}
                      </button>
                    </td>
                  );
                })}
            </tr>
          ))}
        </tbody>
      </table>
      <p>
        記録はこのSafariに保存します。再試行は別記録として残ります。「記録票をダウンロード」で、全試行の本文・プレビュー・操作回数・判定をJSONに書き出せます。
      </p>
      <button type="button" onClick={exportSheet}>
        記録票をダウンロード
      </button>
    </>
  );
}
