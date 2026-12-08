import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { startAutoUpdate } from './lib/updates';
import './styles.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

startAutoUpdate();

// 画面を指で拡大・縮小させない（アプリとして使うため。拡大すると下のタブが画面の外に出る）。
// iOS の Safari は viewport の user-scalable=no を無視することがあるので、拡大の操作そのものを止める。
// touch-action を html 全体に付ける方法は、ホーム画面のアプリでキーボードが出なくなる報告があるので使わない。
for (const type of ['gesturestart', 'gesturechange', 'gestureend']) {
  document.addEventListener(type, (e) => e.preventDefault(), { passive: false });
}
// ダブルタップでの拡大も止める（ボタンの連打は通す）
let lastTouchEnd = 0;
document.addEventListener(
  'touchend',
  (e) => {
    const now = Date.now();
    const target = e.target as HTMLElement | null;
    const onControl = !!target?.closest('button, input, textarea, select, a, label');
    if (!onControl && now - lastTouchEnd < 350) e.preventDefault();
    lastTouchEnd = now;
  },
  { passive: false },
);

// iPhone：キーボードを閉じたあと、ページが上にずれたまま（画面が暗く見える・上が見切れる）になるのを戻す
document.addEventListener('focusout', () => {
  setTimeout(() => {
    const a = document.activeElement;
    const typing = a instanceof HTMLInputElement || a instanceof HTMLTextAreaElement || a instanceof HTMLSelectElement;
    if (!typing) window.scrollTo(0, 0);
  }, 100);
});
