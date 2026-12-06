import { useState } from 'react';
import { supabase } from '../lib/supabase';

/** ログイン（zanryo と同じメールアドレスとパスワード。ここから新しいユーザーは作らない） */
export function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function login(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setBusy(true);
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setBusy(false);
    if (error) setError('メールアドレスかパスワードが違います（zanryo と同じものを使います）');
  }

  return (
    <main className="screen center">
      <h1 className="brand">trainlog</h1>
      <form className="stack" onSubmit={login}>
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
      </form>
    </main>
  );
}
