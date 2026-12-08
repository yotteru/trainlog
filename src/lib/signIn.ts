// 入る画面（2段階）で使う小さな決まり。
// iPhone・iPad のホーム画面に追加したアプリでは、文字の欄とパスワードの欄が同じ画面にあると、
// 入力欄を押したときにアプリが落ちる（2026-12-08 利用者。しおりで切り分けて分かった）。
// そのため、1画面目はメールアドレスだけ、2画面目はパスワードだけにする。

/** 前後の空白を取り、小文字にする */
export function normalizeEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

/** メールアドレスらしいか（@ の前後に文字があり、後ろに . がある） */
export function looksLikeEmail(raw: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizeEmail(raw));
}
