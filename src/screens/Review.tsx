import { useCallback, useEffect, useMemo, useState } from 'react';
import { TimesEditor } from '../components/TimesEditor';
import { loadOtherSets, loadWorkout, messageOf, type SetRow, type WorkoutDetail } from '../lib/api';
import { formatSet, minutesBetween, personalBests, shortDateLabel, timeLabel, volume, type Exercise } from '../lib/workout';

/** 終了 → その回のまとめ（§3.5）。AI のふりかえりはステップ5で足す */
export function Review({
  workoutId,
  exercises,
  onHome,
  onEdit,
}: {
  workoutId: string;
  exercises: Exercise[];
  onHome: () => void;
  onEdit: () => void;
}) {
  const [detail, setDetail] = useState<WorkoutDetail | null>(null);
  const [others, setOthers] = useState<SetRow[] | null>(null);
  const [error, setError] = useState('');
  const [editingTimes, setEditingTimes] = useState(false);

  const load = useCallback(async () => {
    try {
      const d = await loadWorkout(workoutId);
      setDetail(d);
      setOthers(await loadOtherSets([...new Set(d.items.map((i) => i.exercise_id))], workoutId));
    } catch (e) {
      setError(messageOf(e));
    }
  }, [workoutId]);

  useEffect(() => {
    void load();
  }, [load]);

  const exById = useMemo(() => new Map(exercises.map((e) => [e.id, e])), [exercises]);
  const bests = useMemo(() => (detail && others ? personalBests(detail.sets, others) : []), [detail, others]);

  if (error) {
    return (
      <main className="screen center">
        <p className="error">{error}</p>
        <button type="button" className="secondary" onClick={onHome}>
          ホームへ
        </button>
      </main>
    );
  }
  if (!detail) return <main className="screen center"><p className="note">読み込み中…</p></main>;

  const wk = detail.workout;
  const end = wk.ended_at ?? new Date().toISOString();
  const usedItems = detail.items.filter((i) => detail.sets.some((s) => s.item_id === i.id));

  return (
    <div className="app">
      <div className="content">
        <main className="screen">
          <div>
            <h1 className="title">おつかれさまでした</h1>
            <button type="button" className="link-sub" onClick={() => setEditingTimes(true)}>
              {shortDateLabel(wk.started_at)} {timeLabel(wk.started_at)}〜{timeLabel(end)}　{minutesBetween(wk.started_at, end)} 分（押すと時刻を直せる）
            </button>
          </div>
          {editingTimes && (
            <TimesEditor
              workout={wk}
              onCancel={() => setEditingTimes(false)}
              onSaved={() => {
                setEditingTimes(false);
                void load();
              }}
            />
          )}
          <section className="stats">
            <div className="stat">
              <span className="note">種目</span>
              <strong>{usedItems.length}</strong>
            </div>
            <div className="stat">
              <span className="note">セット</span>
              <strong>{detail.sets.length}</strong>
            </div>
            <div className="stat">
              <span className="note">量</span>
              <strong>{volume(detail.sets).toLocaleString('ja-JP')}</strong>
              <span className="note">kg</span>
            </div>
          </section>
          {others === null ? (
            <p className="note">自己ベストを調べています…</p>
          ) : bests.length > 0 ? (
            <section className="card pb">
              <p className="good">自己ベスト更新　{bests.length} つ</p>
              {bests.map((b) => (
                <p key={b.exerciseId}>
                  {exById.get(b.exerciseId)?.name ?? '（種目）'}　{formatSet(b.now)}
                  <span className="note">（前は {formatSet(b.before)}）</span>
                </p>
              ))}
            </section>
          ) : null}
          <section className="card">
            <p className="card-label">種目ごと</p>
            {usedItems.map((i) => (
              <p key={i.id}>
                {i.position}　{exById.get(i.exercise_id)?.name ?? '（種目）'}
                <span className="note">　{detail.sets.filter((s) => s.item_id === i.id).map((s) => formatSet(s)).join('、')}</span>
              </p>
            ))}
          </section>
          <section className="card">
            <p className="note">AI のふりかえり（よかったこと・次の回への提案）は、分析を作るステップ（ステップ5）で、ここに出るようになります。</p>
          </section>
        </main>
      </div>
      <div className="action-bar">
        <div className="two-cols">
          <button type="button" className="secondary" onClick={onEdit}>
            記録を直す
          </button>
          <button type="button" className="primary" onClick={onHome}>
            ホームへ
          </button>
        </div>
      </div>
    </div>
  );
}
