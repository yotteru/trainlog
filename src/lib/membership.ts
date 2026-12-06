import { supabase } from './supabase';

export type Membership =
  | { state: 'member' }
  | { state: 'not-member' }
  | { state: 'not-ready'; detail: string } // SQL を流す前・Data API に trainlog を足す前
  | { state: 'offline' }
  | { state: 'error'; detail: string };

/** エラーの番号と文の先頭（原因を探す手がかりとして画面に小さく出す） */
export function errorDetail(e: { code?: string; message?: string } | null | undefined): string {
  if (!e) return '';
  return [e.code, (e.message ?? '').slice(0, 80)].filter(Boolean).join(' ');
}

/** PostgREST のエラーが「まだ DB の準備ができていない」ものか */
export function isNotReady(e: { code?: string; message?: string }): boolean {
  // PGRST202: 関数が見つからない / PGRST106・PGRST205: スキーマやビューが公開されていない / 42883: 関数が無い / 3F000: スキーマが無い
  return ['PGRST202', 'PGRST106', 'PGRST205', '42883', '3F000'].includes(e.code ?? '');
}

export async function checkMembership(): Promise<Membership> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return { state: 'offline' };
  const { data, error } = await supabase.rpc('is_member');
  if (error) {
    if (isNotReady(error)) return { state: 'not-ready', detail: errorDetail(error) };
    if (error.message?.includes('fetch')) return { state: 'offline' };
    return { state: 'error', detail: errorDetail(error) };
  }
  return data === true ? { state: 'member' } : { state: 'not-member' };
}
