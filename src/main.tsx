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

// iPhone：キーボードを閉じたあと、ページが上にずれたまま（画面が暗く見える・上が見切れる）になるのを戻す
document.addEventListener('focusout', () => {
  setTimeout(() => {
    const a = document.activeElement;
    const typing = a instanceof HTMLInputElement || a instanceof HTMLTextAreaElement || a instanceof HTMLSelectElement;
    if (!typing) window.scrollTo(0, 0);
  }, 100);
});
