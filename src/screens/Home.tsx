import { jpDateLabel } from '../lib/dates';

/** ホーム（ステップ1は骨組みだけ。記録はステップ2で使えるようになる） */
export function Home() {
  return (
    <main className="screen">
      <div className="row-between">
        <h1 className="title">trainlog</h1>
        <span className="note">{jpDateLabel(new Date())}</span>
      </div>
      <section className="card">
        <p>準備ができました。</p>
        <p className="note">筋トレの記録は、次のステップで使えるようになります。</p>
      </section>
      <div className="bottom-actions">
        <button className="primary" disabled>
          筋トレを始める（準備中）
        </button>
      </div>
    </main>
  );
}
