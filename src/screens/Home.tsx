import { useEffect, useState } from 'react';
import { loadHome, messageOf, type HomeData, type Workout } from '../lib/api';
import { jpDateLabel } from '../lib/dates';
import { minutesBetween, missingParts, partLabel, shortDateLabel, timeLabel, type Exercise } from '../lib/workout';

/** ホーム（§3.2）。目標・分析・InBody は、そのステップで足す */
export function Home({
  exercises,
  active,
  busy,
  error,
  onStart,
  onResume,
  onPast,
}: {
  exercises: Exercise[];
  active: Workout | null;
  busy: boolean;
  error: string;
  onStart: () => void;
  onResume: () => void;
  onPast: () => void;
}) {
  const [data, setData] = useState<HomeData | null>(null);
  const [loadError, setLoadError] = useState('');

  useEffect(() => {
    loadHome(exercises)
      .then(setData)
      .catch((e) => setLoadError(messageOf(e)));
  }, [exercises]);

  const missing = data ? missingParts(data.recentSets, new Date()).slice(0, 3) : [];

  return (
    <main className="screen">
      <div className="row-between">
        <h1 className="title">trainlog</h1>
        <span className="note">{jpDateLabel(new Date())}</span>
      </div>

      {active && (
        <section className="card current">
          <p>記録中の筋トレがあります</p>
          <p className="note">開始 {timeLabel(active.started_at)}。続きから記録できます。</p>
        </section>
      )}

      {loadError && <p className="error">{loadError}</p>}
      {!data && !loadError && <p className="note">読み込み中…</p>}
      {data && (
        <>
          <section className="stats">
            <div className="stat">
              <span className="note">今週の筋トレ</span>
              <strong>{data.thisWeekCount}</strong>
              <span className="note">回（目安 2〜3）</span>
            </div>
            <div className="stat wide">
              <span className="note">今週まだの部位</span>
              {missing.length === 0 ? (
                <span className="good">全部位できています</span>
              ) : (
                missing.map((m) => (
                  <span key={m.part}>
                    {partLabel(m.part)}
                    <span className="note">{m.weeks >= 2 ? `・${m.weeks} 週続けて 0 セット` : ''}</span>
                  </span>
                ))
              )}
            </div>
          </section>
          <section className="card">
            {data.last ? (
              <p>
                前回　{shortDateLabel(data.last.workout.started_at)}
                <span className="note">
                  　{minutesBetween(data.last.workout.started_at, data.last.workout.ended_at!)} 分・{data.last.exercises} 種目
                </span>
              </p>
            ) : (
              <p className="note">まだ筋トレの記録がありません。下の「筋トレを始める」から。</p>
            )}
          </section>
        </>
      )}

      {error && <p className="error" role="alert">{error}</p>}

      <div className="bottom-actions stack">
        {active ? (
          <button type="button" className="primary" disabled={busy} onClick={onResume}>
            記録を続ける
          </button>
        ) : (
          <button type="button" className="primary" disabled={busy} onClick={onStart}>
            筋トレを始める
          </button>
        )}
        <button type="button" className="secondary" disabled={busy} onClick={onPast}>
          あとから記録する
        </button>
      </div>
    </main>
  );
}
