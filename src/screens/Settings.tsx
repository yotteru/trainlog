import { versionText } from '../lib/version';

/** 設定（ステップ1：ログアウトと版。目標・種目の管理などはステップ3） */
export function Settings({ onSignOut }: { onSignOut: () => void }) {
  return (
    <main className="screen">
      <h1 className="title">設定</h1>
      <section className="card list">
        <h2 className="card-label">アカウント</h2>
        <button type="button" className="list-row" onClick={onSignOut}>
          <span>ログアウト</span>
          <span aria-hidden="true" className="chevron">›</span>
        </button>
      </section>
      <p className="note">目標・食事の基準・種目の管理は、あとのステップでここに足します。</p>
      <p className="version">{versionText(__APP_VERSION__, __APP_BUILT_AT__)}</p>
    </main>
  );
}
