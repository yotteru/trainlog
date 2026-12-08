import { useState } from 'react';
import { api, messageOf, type Workout } from '../lib/api';
import { endAfterStart, fromInputs, toDateInput, toTimeInput } from '../lib/workout';

/** 開始・終了の時刻を直す（記録中の回は開始だけ） */
export function TimesEditor({ workout, onSaved, onCancel }: { workout: Workout; onSaved: () => void; onCancel: () => void }) {
  const [date, setDate] = useState(toDateInput(workout.started_at));
  const [start, setStart] = useState(toTimeInput(workout.started_at));
  const [end, setEnd] = useState(workout.ended_at ? toTimeInput(workout.ended_at) : '');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const active = !workout.ended_at;

  async function save() {
    setError('');
    const s = fromInputs(date, start);
    const e0 = active ? null : fromInputs(date, end);
    if (!s || (!active && !e0)) {
      setError('日付と時刻を入れてください');
      return;
    }
    const e = e0 ? endAfterStart(s, e0) : null;
    setBusy(true);
    try {
      await api.setTimes(workout.id, s, e);
      onSaved();
    } catch (err) {
      setError(messageOf(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card stack" aria-label="時刻を直す">
      <label className="field">
        日付
        <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
      </label>
      <div className="two-cols">
        <label className="field">
          開始
          <input type="time" value={start} onChange={(e) => setStart(e.target.value)} />
        </label>
        {!active && (
          <label className="field">
            終了
            <input type="time" value={end} onChange={(e) => setEnd(e.target.value)} />
          </label>
        )}
      </div>
      {error && <div className="error" role="alert">{error}</div>}
      <div className="two-cols">
        <button type="button" className="secondary small" onClick={onCancel}>
          やめる
        </button>
        <button type="button" className="primary small" disabled={busy} onClick={() => void save()}>
          時刻を保存
        </button>
      </div>
    </section>
  );
}
