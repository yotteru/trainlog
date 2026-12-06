export type Tab = 'home' | 'history' | 'charts' | 'settings';

const TABS: { tab: Tab; label: string; icon: string }[] = [
  { tab: 'home', label: 'ホーム', icon: 'M3 11l9-7 9 7v9H3z' },
  { tab: 'history', label: '記録', icon: 'M8 6h13M8 12h13M8 18h13M3.5 6h1M3.5 12h1M3.5 18h1' },
  { tab: 'charts', label: 'グラフ', icon: 'M4 20V10M10 20V4M16 20v-7M22 20H2' },
  { tab: 'settings', label: '設定', icon: 'M4 7h9M19 7h1M4 17h3M13 17h7M16 5v4M10 15v4' },
];

/** 画面下の固定タブ：ホーム／記録／グラフ／設定 */
export function TabBar({ tab, onSelect }: { tab: Tab; onSelect: (t: Tab) => void }) {
  return (
    <nav className="tabbar" aria-label="メニュー">
      {TABS.map((t) => (
        <button
          key={t.tab}
          type="button"
          className={`tab ${tab === t.tab ? 'active' : ''}`}
          aria-current={tab === t.tab ? 'page' : undefined}
          onClick={() => onSelect(t.tab)}
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d={t.icon} />
          </svg>
          {t.label}
        </button>
      ))}
    </nav>
  );
}
