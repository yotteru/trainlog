import { useState } from 'react';
import { looksLikeEmail, normalizeEmail } from '../lib/signIn';
import { supabase } from '../lib/supabase';

/**
 * 入る画面（zanryo と同じメールアドレスとパスワード。ここから新しいユーザーは作らない）
 *
 * iPhone・iPad のホーム画面に追加したアプリでは、文字の欄とパスワードの欄が同じ画面にあると、
 * 入力欄を押したときにアプリが落ちる（暗転して元に戻る）。しおりで切り分けて分かった（2026-12-08）。
 * そのため次のようにする（Safari でも同じ形）：
 * - 1画面目はメールアドレスだけ、2画面目はパスワードだけ（画面ごと切り替え、同時に欄を置かない）
 * - form を使わない。Enter とボタンで進む
 * - autocomplete・自動修正を切る。パスワードは type="text" にして CSS で ● にする
 * - 「ログイン」「login」という文言や name を避ける（ボタンは「次へ」「はじめる」）
 */
export function Login() {
  const [step, setStep] = useState<'mail' | 'key'>('mail');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  function next() {
    setError('');
    if (!looksLikeEmail(email)) {
      setError('メールアドレスを入れてください');
      return;
    }
    setStep('key');
  }

  async function start() {
    setError('');
    if (!password) {
      setError('パスワードを入れてください');
      return;
    }
    setBusy(true);
    const { error } = await supabase.auth.signInWithPassword({ email: normalizeEmail(email), password });
    setBusy(false);
    if (error) setError('メールアドレスかパスワードが違います（zanryo と同じものを使います）');
  }

  function back() {
    setPassword('');
    setShow(false);
    setError('');
    setStep('mail');
  }

  return (
    <main className="screen center">
      <h1 className="brand">trainlog</h1>
      {step === 'mail' ? (
        <div className="stack" key="mail">
          <label className="field">
            メールアドレス
            <input
              type="text"
              inputMode="email"
              name="tl-a"
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                setError('');
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') next();
              }}
            />
          </label>
          {error && <div className="error" role="alert">{error}</div>}
          <button type="button" className="primary" onClick={next}>
            次へ
          </button>
          <p className="note">zanryo と同じメールアドレスとパスワードを使います。</p>
        </div>
      ) : (
        <div className="stack" key="key">
          <p className="note">{normalizeEmail(email)}</p>
          <label className="field">
            パスワード
            <span className="with-toggle">
              <input
                type="text"
                name="tl-b"
                className={show ? '' : 'masked'}
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setError('');
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') void start();
                }}
              />
              <button type="button" className="toggle" onClick={() => setShow(!show)} aria-pressed={show}>
                {show ? '隠す' : '表示'}
              </button>
            </span>
          </label>
          {error && <div className="error" role="alert">{error}</div>}
          <button type="button" className="primary" disabled={busy} onClick={() => void start()}>
            {busy ? '確かめています…' : 'はじめる'}
          </button>
          <button type="button" className="link-btn" onClick={back}>
            メールアドレスを直す
          </button>
        </div>
      )}
    </main>
  );
}
