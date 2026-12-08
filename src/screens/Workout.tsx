import { useCallback, useEffect, useMemo, useState } from 'react';
import { NumberField } from '../components/NumberField';
import { TimesEditor } from '../components/TimesEditor';
import { api, loadPreviousSets, loadWorkout, messageOf, type Item, type WorkoutDetail } from '../lib/api';
import {
  bestSet,
  compareWithPrev,
  elapsedLabel,
  formatSet,
  formatWeight,
  isTimeToRaise,
  nextSetValue,
  parseReps,
  parseWeight,
  shortDateLabel,
  stepReps,
  stepWeight,
  timeLabel,
  type BodyPart,
  type Exercise,
  type SetValue,
} from '../lib/workout';
import { Pick } from './Pick';

type Prev = { startedAt: string | null; sets: SetValue[] };

/**
 * 記録中（§3.3）。終わった回（あとから記録・記録を直す）も同じ画面で入れる。
 * 種目は取り組んだ順に並び、今の種目のカードに前回の値・今日のセット・重さと回数の欄が出る。
 */
export function WorkoutScreen({
  workoutId,
  exercises,
  onExerciseCreated,
  onDone,
  onDeleted,
}: {
  workoutId: string;
  exercises: Exercise[];
  onExerciseCreated: () => Promise<Exercise[]>;
  onDone: () => void;
  onDeleted: () => void;
}) {
  const [detail, setDetail] = useState<WorkoutDetail | null>(null);
  const [loadError, setLoadError] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [currentId, setCurrentId] = useState<string | null>(null);
  const [prev, setPrev] = useState<Record<string, Prev>>({});
  const [weight, setWeight] = useState('');
  const [reps, setReps] = useState('');
  const [editingSet, setEditingSet] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);
  const [editingTimes, setEditingTimes] = useState(false);
  const [now, setNow] = useState(Date.now());

  const exById = useMemo(() => new Map(exercises.map((e) => [e.id, e])), [exercises]);
  const active = detail ? !detail.workout.ended_at : false;

  const reload = useCallback(async () => {
    const d = await loadWorkout(workoutId);
    setDetail(d);
    return d;
  }, [workoutId]);

  useEffect(() => {
    reload()
      .then((d) => setCurrentId((c) => c ?? d.items[d.items.length - 1]?.id ?? null))
      .catch((e) => setLoadError(messageOf(e)));
  }, [reload]);

  // 経過時間（記録中だけ）
  useEffect(() => {
    if (!active) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [active]);

  const current: Item | undefined = detail?.items.find((i) => i.id === currentId);
  const currentEx = current ? exById.get(current.exercise_id) : undefined;
  const todaySets = useMemo(() => (detail && current ? detail.sets.filter((s) => s.item_id === current.id) : []), [detail, current]);
  const currentPrev = current ? prev[current.exercise_id] : undefined;

  // 今の種目の前回の値を読む
  useEffect(() => {
    if (!current || prev[current.exercise_id]) return;
    loadPreviousSets(current.exercise_id, workoutId)
      .then((p) => setPrev((m) => ({ ...m, [current.exercise_id]: p })))
      .catch(() => setPrev((m) => ({ ...m, [current.exercise_id]: { startedAt: null, sets: [] } })));
  }, [current, prev, workoutId]);

  // 欄に次のセットの値を入れる（種目を変えたとき・記録したとき・前回の値を読んだとき）
  const fillNext = useCallback(() => {
    if (!currentEx || !currentPrev) return;
    const v = nextSetValue(currentPrev.sets, todaySets, currentEx);
    setWeight(v.weight === null ? '' : formatWeight(v.weight));
    setReps(String(v.reps));
    setEditingSet(null);
  }, [currentEx, currentPrev, todaySets]);

  useEffect(() => {
    if (!editingSet) fillNext();
    // 記録したセットの数が変わったときと、種目・前回の値が変わったときだけ入れ直す
  }, [currentId, currentPrev, todaySets.length]);

  async function run(fn: () => Promise<void>) {
    setError('');
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      setError(messageOf(e));
    } finally {
      setBusy(false);
    }
  }

  const bw = currentEx?.is_bodyweight ?? false;
  const w = bw ? null : parseWeight(weight);
  const r = parseReps(reps);
  const valid = !!current && r !== null && (bw || w !== null);

  function recordSet() {
    if (!current || !valid) return;
    const v: SetValue = { weight: bw ? null : w, reps: r! };
    void run(async () => {
      if (editingSet) await api.updateSet(editingSet, v);
      else await api.addSet(current.id, v);
      setEditingSet(null);
      await reload();
    });
  }

  function startEdit(setId: string) {
    const s = detail?.sets.find((x) => x.id === setId);
    if (!s) return;
    setEditingSet(setId);
    setWeight(s.weight === null ? '' : formatWeight(s.weight));
    setReps(String(s.reps));
    setError('');
  }

  function deleteSet() {
    if (!editingSet || !window.confirm('このセットを消しますか？')) return;
    const id = editingSet;
    void run(async () => {
      await api.deleteSet(id);
      setEditingSet(null);
      await reload();
    });
  }

  function removeItem() {
    if (!current || !currentEx) return;
    if (!window.confirm(`「${currentEx.name}」をこの回から外しますか？（記録したセットも消えます）`)) return;
    const id = current.id;
    void run(async () => {
      await api.deleteItem(id);
      const d = await reload();
      setCurrentId(d.items[d.items.length - 1]?.id ?? null);
    });
  }

  async function addExercise(ex: Exercise) {
    const itemId = await api.addItem(workoutId, ex.id);
    await reload();
    setCurrentId(itemId);
    setPicking(false);
  }

  async function createExercise(name: string, part: BodyPart, step: number, isBodyweight: boolean) {
    const id = await api.saveExercise(name, part, step, isBodyweight);
    const list = await onExerciseCreated();
    const ex = list.find((e) => e.id === id);
    if (ex) await addExercise(ex);
  }

  function finish() {
    if (!detail) return;
    if (detail.sets.length === 0) {
      if (window.confirm('セットがまだ無いので、この回を消しますか？')) void run(async () => { await api.deleteWorkout(workoutId); onDeleted(); });
      return;
    }
    if (!active) {
      onDone();
      return;
    }
    if (!window.confirm('筋トレを終えますか？')) return;
    void run(async () => {
      await api.finish(workoutId);
      onDone();
    });
  }

  function deleteWorkout() {
    if (!window.confirm('この回の記録をすべて消しますか？（元に戻せません）')) return;
    void run(async () => {
      await api.deleteWorkout(workoutId);
      onDeleted();
    });
  }

  if (loadError) {
    return (
      <main className="screen center">
        <p className="error">{loadError}</p>
        <button type="button" className="secondary" onClick={onDeleted}>
          ホームへ
        </button>
      </main>
    );
  }
  if (!detail) return <main className="screen center"><p className="note">読み込み中…</p></main>;

  if (picking) {
    return (
      <Pick
        exercises={exercises}
        doneToday={new Set(detail.items.map((i) => i.exercise_id))}
        onSelect={addExercise}
        onCreate={createExercise}
        onClose={() => setPicking(false)}
      />
    );
  }

  const wk = detail.workout;
  const raise = currentEx && currentPrev ? isTimeToRaise(currentPrev.sets, currentEx.is_bodyweight) : false;

  return (
    <div className="app">
      <div className="content">
        <main className="screen">
          <header className="row-between workout-head">
            <div>
              <h1 className="title">{active ? `記録中　${elapsedLabel(now - new Date(wk.started_at).getTime())}` : `${shortDateLabel(wk.started_at)}の記録`}</h1>
              <button type="button" className="link-sub" onClick={() => setEditingTimes(true)}>
                {active ? `開始 ${timeLabel(wk.started_at)}（押すと直せる）` : `${timeLabel(wk.started_at)}〜${timeLabel(wk.ended_at!)}（押すと直せる）`}
              </button>
            </div>
            <button type="button" className="head-btn" disabled={busy} onClick={finish}>
              {active ? '終了' : '完了'}
            </button>
          </header>

          {editingTimes && (
            <TimesEditor
              workout={wk}
              onCancel={() => setEditingTimes(false)}
              onSaved={() => {
                setEditingTimes(false);
                void reload();
              }}
            />
          )}

          {detail.items.length === 0 && (
            <section className="card">
              <p>まず、最初の種目を選びます。</p>
              <p className="note">一度登録した種目は、次から一覧で選べます。</p>
            </section>
          )}

          {detail.items.map((item) => {
            const ex = exById.get(item.exercise_id);
            const sets = detail.sets.filter((s) => s.item_id === item.id);
            if (item.id !== currentId) {
              const best = bestSet(sets);
              return (
                <button key={item.id} type="button" className="item-row" onClick={() => setCurrentId(item.id)}>
                  <span>
                    {item.position}　{ex?.name ?? '（種目）'}
                  </span>
                  <span className="note">
                    {sets.length} セット{best ? `　${formatSet(best)} が最高` : ''}
                  </span>
                </button>
              );
            }
            return (
              <section key={item.id} className="card current" aria-label="今の種目">
                <div className="row-between">
                  <h2 className="item-title">
                    {item.position}　{ex?.name ?? '（種目）'}
                  </h2>
                  <span className="note">今 {sets.length} セット</span>
                </div>
                <p className="note">
                  {!currentPrev
                    ? '前回を読み込み中…'
                    : currentPrev.sets.length === 0
                      ? '前回の記録はありません'
                      : `前回 ${shortDateLabel(currentPrev.startedAt!)}：${currentPrev.sets.map((s) => formatSet(s).replace(' kg', '')).join('、')}`}
                </p>
                {raise && (
                  <p className="raise">上げどき：前回は全セット 12 回に届きました。重さを 1 段（{currentEx!.weight_step} kg）上げて入れてあります。</p>
                )}
                {sets.length > 0 && (
                  <div className="set-list">
                    {sets.map((s, i) => (
                      <button
                        key={s.id}
                        type="button"
                        className={`set-row ${editingSet === s.id ? 'editing' : ''}`}
                        onClick={() => (editingSet === s.id ? fillNext() : startEdit(s.id))}
                      >
                        <span className="note">{i + 1} セット目</span>
                        <span>{formatSet(s)}</span>
                        <span className="good">{compareWithPrev(s, currentPrev?.sets[i])}</span>
                      </button>
                    ))}
                  </div>
                )}
                <div className="two-cols">
                  {bw ? (
                    <div className="numfield">
                      <span className="numfield-label">重さ</span>
                      <div className="bw">自重</div>
                    </div>
                  ) : (
                    <NumberField
                      label="重さ（kg）"
                      decimal
                      value={weight}
                      invalid={w === null}
                      onChange={setWeight}
                      onMinus={() => setWeight(formatWeight(stepWeight(w ?? 0, -(currentEx?.weight_step ?? 2.5))))}
                      onPlus={() => setWeight(formatWeight(stepWeight(w ?? 0, currentEx?.weight_step ?? 2.5)))}
                    />
                  )}
                  <NumberField
                    label="回数"
                    value={reps}
                    invalid={r === null}
                    onChange={setReps}
                    onMinus={() => setReps(String(stepReps(r ?? 1, -1)))}
                    onPlus={() => setReps(String(stepReps(r ?? 0, 1)))}
                  />
                </div>
                <p className="note">
                  {editingSet ? 'このセットを直しています。もう一度押すと、やめます。' : '欄には前回の同じセットの値が最初から入ります。数字を押せば直接入力もできます。'}
                </p>
                <button type="button" className="link-btn left danger" onClick={removeItem}>
                  この種目を外す
                </button>
              </section>
            );
          })}

          <button type="button" className="secondary" onClick={() => setPicking(true)}>
            ＋ {detail.items.length === 0 ? '種目を選ぶ' : '次の種目を選ぶ'}
          </button>

          {error && <div className="error" role="alert">{error}</div>}

          <button type="button" className="link-btn danger" onClick={deleteWorkout}>
            この回を消す
          </button>
        </main>
      </div>
      {current && (
        <div className="action-bar">
          {editingSet ? (
            <div className="two-cols">
              <button type="button" className="secondary" disabled={busy} onClick={deleteSet}>
                消す
              </button>
              <button type="button" className="primary" disabled={busy || !valid} onClick={recordSet}>
                このセットを直す
              </button>
            </div>
          ) : (
            <button type="button" className="primary" disabled={busy || !valid} onClick={recordSet}>
              このセットを記録
            </button>
          )}
        </div>
      )}
    </div>
  );
}
