import { useState } from 'react';
import { TabBar, type Tab } from '../components/TabBar';
import { Home } from './Home';
import { Placeholder } from './Placeholder';
import { Settings } from './Settings';

/** ログインしたあとの画面：上が中身、下が固定のタブ */
export function Shell({ offline, onSignOut }: { offline: boolean; onSignOut: () => void }) {
  const [tab, setTab] = useState<Tab>('home');
  return (
    <div className="app">
      {offline && <div className="offline" role="status">通信できません。つながると最新になります。</div>}
      <div className="content">
        {tab === 'home' && <Home />}
        {tab === 'history' && <Placeholder title="記録" text="筋トレと InBody の記録が、日付順にここに並びます（ステップ3で作ります）。" />}
        {tab === 'charts' && <Placeholder title="グラフ" text="種目の重さの伸び・体の数値・部位のバランスを見られるようになります（ステップ4で作ります）。" />}
        {tab === 'settings' && <Settings onSignOut={onSignOut} />}
      </div>
      <TabBar tab={tab} onSelect={setTab} />
    </div>
  );
}
