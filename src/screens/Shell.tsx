import { useCallback, useEffect, useRef, useState } from 'react';
import { TabBar, type Tab } from '../components/TabBar';
import { api, loadActiveWorkout, loadExercises, messageOf, type Workout } from '../lib/api';
import type { Exercise } from '../lib/workout';
import { Home } from './Home';
import { PastForm } from './PastForm';
import { Placeholder } from './Placeholder';
import { Review } from './Review';
import { Settings } from './Settings';
import { WorkoutScreen } from './Workout';

type View = { kind: 'tabs' } | { kind: 'past' } | { kind: 'workout'; id: string } | { kind: 'review'; id: string };

/** 入ったあとの画面：上が中身、下が固定のタブ。記録中・終了の画面はタブを隠す */
export function Shell({ offline, onSignOut }: { offline: boolean; onSignOut: () => void }) {
  const [tab, setTab] = useState<Tab>('home');
  const [view, setView] = useState<View>({ kind: 'tabs' });
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [active, setActive] = useState<Workout | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const first = useRef(true);

  const refreshExercises = useCallback(async () => {
    const list = await loadExercises();
    setExercises(list);
    return list;
  }, []);

  const refresh = useCallback(async () => {
    try {
      const [, a] = await Promise.all([refreshExercises(), loadActiveWorkout()]);
      setActive(a);
      // アプリを閉じても続きから（§3.3）：開いたときに記録中の回があれば、その画面を出す
      if (first.current && a) setView({ kind: 'workout', id: a.id });
      first.current = false;
    } catch (e) {
      setError(messageOf(e));
    }
  }, [refreshExercises]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  function backHome() {
    setView({ kind: 'tabs' });
    setTab('home');
    void refresh();
  }

  async function start() {
    setError('');
    setBusy(true);
    try {
      const id = await api.startWorkout();
      setView({ kind: 'workout', id });
    } catch (e) {
      setError(messageOf(e));
    } finally {
      setBusy(false);
    }
  }

  if (view.kind === 'past') {
    return (
      <div className="app">
        <div className="content">
          <PastForm onCancel={backHome} onCreated={(id) => setView({ kind: 'workout', id })} />
        </div>
      </div>
    );
  }
  if (view.kind === 'workout') {
    return (
      <WorkoutScreen
        key={view.id}
        workoutId={view.id}
        exercises={exercises}
        onExerciseCreated={refreshExercises}
        onDone={() => setView({ kind: 'review', id: view.id })}
        onDeleted={backHome}
      />
    );
  }
  if (view.kind === 'review') {
    return <Review key={view.id} workoutId={view.id} exercises={exercises} onHome={backHome} onEdit={() => setView({ kind: 'workout', id: view.id })} />;
  }

  return (
    <div className="app">
      {offline && <div className="offline" role="status">通信できません。つながると最新になります。</div>}
      <div className="content">
        {tab === 'home' && (
          <Home
            exercises={exercises}
            active={active}
            busy={busy}
            error={error}
            onStart={() => void start()}
            onResume={() => active && setView({ kind: 'workout', id: active.id })}
            onPast={() => setView({ kind: 'past' })}
          />
        )}
        {tab === 'history' && <Placeholder title="記録" text="筋トレと InBody の記録が、日付順にここに並びます（ステップ3で作ります）。" />}
        {tab === 'charts' && <Placeholder title="グラフ" text="種目の重さの伸び・体の数値・部位のバランスを見られるようになります（ステップ4で作ります）。" />}
        {tab === 'settings' && <Settings onSignOut={onSignOut} />}
      </div>
      <TabBar tab={tab} onSelect={setTab} />
    </div>
  );
}
