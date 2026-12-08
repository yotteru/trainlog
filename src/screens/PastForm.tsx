import { useState } from 'react';
import { api, messageOf } from '../lib/api';
import { endAfterStart, fromInputs, toDateInput, toTimeInput } from '../lib/workout';

/** あとから記録する（§3.3）：日付と開始・終了の時刻を決めて、記録の画面で入れる */
export function PastForm({ onCreated, onCancel }: { onCreated: (id: string) => void; onCancel: () => void }) {
  const now = new Date();
  const hourAgo = new Date(now.getTime() - 60 * 60 * 1000);
  const [date, setDate] = useState(toDateInput(hourAgo));
  const [start, setStart] = useState(toTimeInput(hourAgo));
  const [end, setEnd] = useState(toTimeInput(now));
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function create() {
    setError('');
    const s = fromInputs(date, start);
    const e0 = fromInputs(date, end);
    if (!s || !e0) {
      setError('日付と時刻を入れてください');
      return;
    }
    setBusy(true);
    try {
      onCreated(await api.recordPast(s, endAfterStart(s, e0)));
    } catch (err) {
      setError(messageOf(err));
      setBusy(false);
    }
  }

  return (
    <main className="screen">
      <div className="row-between">
        <h1 className="title">あとから記録する</h1>
        <button type="button" className="link-btn" onClick={onCancel}>
          閉じる
        </button>
      </div>
      <p className="note">筋トレをした日と、始まり・終わりの時刻を入れます。種目とセットは次の画面で入れます。</p>
      <label className="field">
        日付
        <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
      </label>
      <div className="two-cols">
        <label className="field">
          開始
          <input type="time" value={start} onChange={(e) => setStart(e.target.value)} />
        </label>
        <label className="field">
          終了
          <input type="time" value={end} onChange={(e) => setEnd(e.target.value)} />
        </label>
      </div>
      {error && <div className="error" role="alert">{error}</div>}
      <div className="bottom-actions">
        <button type="button" className="primary" disabled={busy} onClick={() => void create()}>
          次へ（種目とセットを入れる）
        </button>
      </div>
    </main>
  );
}
