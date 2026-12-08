import { useMemo, useState } from 'react';
import { messageOf } from '../lib/api';
import { BODY_PARTS, partLabel, shortDateLabel, sortForPick, type BodyPart, type Exercise } from '../lib/workout';

const STEPS = [1, 1.25, 2.5, 5];

/** 種目を選ぶ（§3.4）：よく使う順の一覧、名前で探す、部位で絞る、新しい種目を登録 */
export function Pick({
  exercises,
  doneToday,
  onSelect,
  onCreate,
  onClose,
}: {
  exercises: Exercise[];
  doneToday: Set<string>;
  onSelect: (ex: Exercise) => Promise<void>;
  onCreate: (name: string, part: BodyPart, step: number, isBodyweight: boolean) => Promise<void>;
  onClose: () => void;
}) {
  const [query, setQuery] = useState('');
  const [part, setPart] = useState<BodyPart | 'all'>('all');
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const [newPart, setNewPart] = useState<BodyPart | null>(null);
  const [step, setStep] = useState(2.5);
  const [bodyweight, setBodyweight] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const list = useMemo(() => sortForPick(exercises, doneToday, part, query), [exercises, doneToday, part, query]);

  async function run(fn: () => Promise<void>) {
    setError('');
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      setError(messageOf(e));
      setBusy(false);
    }
  }

  function openAdd() {
    setName(query.trim());
    setNewPart(part === 'all' ? null : part);
    setAdding(true);
    setError('');
  }

  if (adding) {
    return (
      <main className="screen">
        <div className="row-between">
          <h1 className="title">新しい種目を登録</h1>
          <button type="button" className="link-btn" onClick={() => setAdding(false)}>
            もどる
          </button>
        </div>
        <label className="field">
          名前
          <input type="text" autoComplete="off" maxLength={40} value={name} onChange={(e) => setName(e.target.value)} placeholder="例：ラットプルダウン" />
        </label>
        <div className="field">
          部位
          <div className="chips">
            {BODY_PARTS.map((b) => (
              <button key={b.id} type="button" className={`chip ${newPart === b.id ? 'on' : ''}`} aria-pressed={newPart === b.id} onClick={() => setNewPart(b.id)}>
                {b.label}
              </button>
            ))}
          </div>
        </div>
        <label className="check">
          <input type="checkbox" checked={bodyweight} onChange={(e) => setBodyweight(e.target.checked)} />
          自重の種目（重さを入れない）
        </label>
        {!bodyweight && (
          <div className="field">
            上げる幅（12 回に届いたら、この分だけ重さを上げる）
            <div className="chips">
              {STEPS.map((s) => (
                <button key={s} type="button" className={`chip ${step === s ? 'on' : ''}`} aria-pressed={step === s} onClick={() => setStep(s)}>
                  {s} kg
                </button>
              ))}
            </div>
          </div>
        )}
        {error && <div className="error" role="alert">{error}</div>}
        <div className="bottom-actions">
          <button
            type="button"
            className="primary"
            disabled={busy || !name.trim() || !newPart}
            onClick={() => void run(() => onCreate(name.trim(), newPart!, step, bodyweight))}
          >
            登録して、この種目をする
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="screen">
      <div className="row-between">
        <h1 className="title">次の種目を選ぶ</h1>
        <button type="button" className="link-btn" onClick={onClose}>
          閉じる
        </button>
      </div>
      <label className="field">
        名前で探す
        <input type="text" autoComplete="off" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="例：スクワット" />
      </label>
      <div className="chips">
        <button type="button" className={`chip ${part === 'all' ? 'on' : ''}`} aria-pressed={part === 'all'} onClick={() => setPart('all')}>
          すべて
        </button>
        {BODY_PARTS.map((b) => (
          <button key={b.id} type="button" className={`chip ${part === b.id ? 'on' : ''}`} aria-pressed={part === b.id} onClick={() => setPart(b.id)}>
            {b.label}
          </button>
        ))}
      </div>
      {error && <div className="error" role="alert">{error}</div>}
      <section className="card list">
        <h2 className="card-label">よく使う順（今日もうやったものは下に）</h2>
        {list.length === 0 && <p className="note empty">{exercises.length === 0 ? 'まだ種目がありません。下の「＋ 新しい種目を登録」から。' : '合う種目がありません。'}</p>}
        {list.map((e) => (
          <button key={e.id} type="button" className="list-row" disabled={busy} onClick={() => void run(() => onSelect(e))}>
            <span className="pick-main">
              <span>{e.name}</span>
              <span className="note">
                {partLabel(e.body_part)}
                {doneToday.has(e.id) ? '　今日済み' : e.last_used_at ? `　前回 ${shortDateLabel(e.last_used_at)}` : '　まだ記録なし'}
              </span>
            </span>
            <span className="note">{e.use_count} 回</span>
          </button>
        ))}
      </section>
      <div className="bottom-actions">
        <button type="button" className="secondary" onClick={openAdd}>
          ＋ 新しい種目を登録
        </button>
      </div>
    </main>
  );
}
