// ログインの入力欄の種類。
// iPhone のホーム画面に追加したアプリでは、パスワードの自動入力（キーチェーン）が出るところで
// 画面が暗くなって固まり、入力できないことがある（2026-12-08 利用者。zanryo でも同じ）。
// そのため、ホーム画面のアプリでは最初から「自動入力を使わない入力欄（plain）」にする。
// Safari では、ふだんの入力欄（auto。パスワードの自動入力が使える）にする。
export type LoginMode = 'auto' | 'plain';

const KEY = 'trainlog-login-mode';

/** 保存した選び方があればそれ、無ければホーム画面のアプリなら plain */
export function defaultLoginMode(standalone: boolean, saved: string | null): LoginMode {
  if (saved === 'auto' || saved === 'plain') return saved;
  return standalone ? 'plain' : 'auto';
}

/** ホーム画面に追加したアプリとして開いているか */
export function isStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return nav.standalone === true || window.matchMedia?.('(display-mode: standalone)').matches === true;
}

export function loadLoginMode(): LoginMode {
  let saved: string | null = null;
  try {
    saved = localStorage.getItem(KEY);
  } catch {
    // 読めなくてもよい
  }
  return defaultLoginMode(isStandalone(), saved);
}

export function saveLoginMode(mode: LoginMode) {
  try {
    localStorage.setItem(KEY, mode);
  } catch {
    // 保存できなくてもよい
  }
}
