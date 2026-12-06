import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const configured = Boolean(url && key);

// zanryo・shiori と同じプロジェクトなので、このアプリのビューと関数は trainlog スキーマを使う。
// ログインの保存場所も zanryo（同じ yotteru.github.io）と分ける。
export const supabase = createClient(url || 'http://localhost', key || 'missing', {
  db: { schema: 'trainlog' },
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
    storageKey: 'trainlog-auth',
  },
});
