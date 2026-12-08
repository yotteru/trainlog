import { useState } from 'react';
import { loadLoginMode, saveLoginMode, type LoginMode } from '../lib/loginMode';
import { supabase } from '../lib/supabase';

/**
 * ログイン（zanryo と同じメールアドレスとパスワード。ここから新しいユーザーは作らない）
 * - auto：ふだんの入力欄（パスワードの自動入力が使える）。Safari ではこちら
 * - plain：自動入力を使わない入力欄。ホーム画面のアプリで、入力しようとすると画面が暗くなって固まるのを避ける
 *   （form・type="password"・autocomplete を使わず、文字は CSS で ● にする）
 */
export function Login() {
  const [mode, setMode] = useState<LoginMode>(loadLoginMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function login() {
    setError('');
    if (!email.trim() || !password) {
      setError('メールアドレスとパスワードを入れてください');
      return;
    }
    setBusy(true);
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setBusy(false);
    if (error) setError('メールアドレスかパスワードが違います（zanryo と同じものを使います）');
  }

  function switchMode(next: LoginMode) {
    setMode(next);
    saveLoginMode(next);
    setError('');
  }

  return (
    <main className="screen center">
      <h1 className="brand">trainlog</h1>
      {mode === 'auto' ? (
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault();
            void login();
          }}
        >
          <label className="field">
            メールアドレス
            <input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </label>
          <label className="field">
            パスワード
            <input type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
          </label>
          {error && <div className="error" role="alert">{error}</div>}
          <button className="primary" disabled={busy}>
            ログイン
          </button>
          <p className="note">zanryo と同じメールアドレスとパスワードでログインします。</p>
          <button type="button" className="link-btn" onClick={() => switchMode('plain')}>
            入力しようとすると画面が暗くなる・固まるとき
          </button>
        </form>
      ) : (
        <div className="stack">
          <label className="field">
            メールアドレス
            <input
              type="text"
              inputMode="email"
              name="tl-mail"
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>
          <label className="field">
            パスワード
            <span className="with-toggle">
              <input
                type="text"
                name="tl-key"
                className={show ? '' : 'masked'}
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') void login();
                }}
              />
              <button type="button" className="toggle" onClick={() => setShow(!show)} aria-pressed={show}>
                {show ? '隠す' : '表示'}
              </button>
            </span>
          </label>
          {error && <div className="error" role="alert">{error}</div>}
          <button type="button" className="primary" disabled={busy} onClick={() => void login()}>
            ログイン
          </button>
          <p className="note">
            zanryo と同じメールアドレスとパスワードを、手で入れてください（パスワードの自動入力は使いません。画面が固まるのを避けるため）。
          </p>
          <button type="button" className="link-btn" onClick={() => switchMode('auto')}>
            パスワードの自動入力を使う入力欄にもどす
          </button>
        </div>
      )}
    </main>
  );
}
