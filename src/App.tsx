import { useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { checkMembership, type Membership } from './lib/membership';
import { configured, supabase } from './lib/supabase';
import { Login } from './screens/Login';
import { Shell } from './screens/Shell';

export function App() {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [membership, setMembership] = useState<Membership | null>(null);

  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  const uid = session?.user.id;
  useEffect(() => {
    if (!uid) return;
    setMembership(null);
    void checkMembership().then(setMembership);
  }, [uid]);

  const signOut = () => void supabase.auth.signOut();

  if (!configured) {
    return (
      <main className="screen center">
        <h1 className="brand">trainlog</h1>
        <p>設定がありません。VITE_SUPABASE_URL と VITE_SUPABASE_ANON_KEY を設定してビルドしてください（.env.example）。</p>
      </main>
    );
  }
  if (session === undefined) return <main className="screen center"><p className="note">読み込み中…</p></main>;
  if (!session) return <Login />;
  if (!membership) return <main className="screen center"><p className="note">読み込み中…</p></main>;

  if (membership.state === 'member' || membership.state === 'offline') {
    return <Shell offline={membership.state === 'offline'} onSignOut={signOut} />;
  }
  return (
    <main className="screen center">
      <h1 className="brand">trainlog</h1>
      {membership.state === 'not-member' && (
        <>
          <p>このアプリを使える人として、まだ登録されていません。</p>
          <p className="note">
            Supabase の SQL Editor で <code>10_add_member.sql</code> を流してください（手順は docs/setup-step1.md）。あなたの UID：
          </p>
          <code className="uid">{session.user.id}</code>
        </>
      )}
      {membership.state === 'not-ready' && (
        <>
          <p>データベースの準備がまだのようです（SQL を流す・Data API に trainlog を足す。docs/setup-step1.md）。</p>
          <p className="note">{membership.detail}</p>
        </>
      )}
      {membership.state === 'error' && (
        <>
          <p>読み込めませんでした。少し待ってから開き直してください。</p>
          <p className="note">{membership.detail}</p>
        </>
      )}
      <button className="secondary" onClick={signOut}>
        ログアウト
      </button>
    </main>
  );
}
