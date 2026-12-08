// Supabase とのやりとり（読むのはビュー、書くのは関数だけ。仕様 §4.2・CLAUDE.md）。
import { errorDetail } from './membership';
import { supabase } from './supabase';
import { weekStart, MISSING_WEEKS, type BodyPart, type Exercise, type SetValue } from './workout';

export type Workout = { id: string; started_at: string; ended_at: string | null };
export type Item = { id: string; workout_id: string; exercise_id: string; position: number };
export type SetRow = { id: string; item_id: string; workout_id: string; exercise_id: string; position: number; weight: number | null; reps: number };

/** 画面に出すエラーの文。DB の関数が出す日本語の文はそのまま、ほかは短い案内＋手がかり */
export function errorText(e: { code?: string; message?: string } | null | undefined): string {
  if (!e) return '';
  if (['22023', '23505', 'P0002', '42501'].includes(e.code ?? '')) return e.message ?? '';
  if (e.message?.includes('fetch')) return '通信できませんでした。電波のよいところで、もう一度押してください。';
  return `保存・読み込みができませんでした。もう一度押してください（${errorDetail(e)}）`;
}

class ApiError extends Error {}

function check<T>(r: { data: T; error: { code?: string; message?: string } | null }): T {
  if (r.error) throw new ApiError(errorText(r.error));
  return r.data;
}

/** 数（numeric）は文字で返ってくることがあるので数にする */
const num = (v: unknown): number | null => (v === null || v === undefined ? null : Number(v));

function toSet(r: Record<string, unknown>): SetRow {
  return {
    id: String(r.id),
    item_id: String(r.item_id),
    workout_id: String(r.workout_id),
    exercise_id: String(r.exercise_id),
    position: Number(r.position),
    weight: num(r.weight),
    reps: Number(r.reps),
  };
}

function toExercise(r: Record<string, unknown>): Exercise {
  return {
    id: String(r.id),
    name: String(r.name),
    body_part: r.body_part as BodyPart,
    weight_step: Number(r.weight_step),
    is_bodyweight: Boolean(r.is_bodyweight),
    hidden: Boolean(r.hidden),
    use_count: Number(r.use_count ?? 0),
    last_used_at: (r.last_used_at as string | null) ?? null,
  };
}

// ---------------------------------------------------------------------------
// 読む
// ---------------------------------------------------------------------------

export async function loadExercises(): Promise<Exercise[]> {
  const data = check(await supabase.from('exercises').select('*'));
  return (data ?? []).map(toExercise);
}

/** 記録中（終わっていない）の回。無ければ null */
export async function loadActiveWorkout(): Promise<Workout | null> {
  const data = check(await supabase.from('workouts').select('id,started_at,ended_at').is('ended_at', null).limit(1));
  return (data?.[0] as Workout | undefined) ?? null;
}

export type WorkoutDetail = { workout: Workout; items: Item[]; sets: SetRow[] };

export async function loadWorkout(id: string): Promise<WorkoutDetail> {
  const [w, items, sets] = await Promise.all([
    supabase.from('workouts').select('id,started_at,ended_at').eq('id', id).maybeSingle(),
    supabase.from('workout_items').select('id,workout_id,exercise_id,position').eq('workout_id', id).order('position'),
    supabase.from('sets').select('*').eq('workout_id', id).order('position'),
  ]);
  const workout = check(w) as Workout | null;
  if (!workout) throw new ApiError('この記録は見つかりません（消した可能性があります）。');
  return {
    workout,
    items: (check(items) ?? []) as Item[],
    sets: (check(sets) ?? []).map((r) => toSet(r as Record<string, unknown>)),
  };
}

/** 前回の同じ種目のセット（この回より前の回から） */
export async function loadPreviousSets(exerciseId: string, beforeWorkout: string): Promise<{ startedAt: string | null; sets: SetValue[] }> {
  const data = check(await supabase.rpc('previous_sets', { p_exercise_id: exerciseId, p_before_workout: beforeWorkout })) as
    | { started_at: string; weight: unknown; reps: number }[]
    | null;
  const rows = data ?? [];
  return { startedAt: rows[0]?.started_at ?? null, sets: rows.map((r) => ({ weight: num(r.weight), reps: Number(r.reps) })) };
}

/** ほかの回の、同じ種目のセット（自己ベストを比べる） */
export async function loadOtherSets(exerciseIds: string[], workoutId: string): Promise<SetRow[]> {
  if (exerciseIds.length === 0) return [];
  const data = check(await supabase.from('sets').select('*').in('exercise_id', exerciseIds).neq('workout_id', workoutId));
  return (data ?? []).map((r) => toSet(r as Record<string, unknown>));
}

export type HomeData = {
  thisWeekCount: number;
  last: { workout: Workout; exercises: number } | null;
  recentSets: { started_at: string; body_part: string }[];
};

/** ホームに出すもの：今週の回数、前回、直近の週の部位 */
export async function loadHome(exercises: Exercise[], now = new Date()): Promise<HomeData> {
  const from = new Date(weekStart(now).getTime() - (MISSING_WEEKS - 1) * 7 * 24 * 60 * 60 * 1000).toISOString();
  const workouts = (check(
    await supabase.from('workouts').select('id,started_at,ended_at').gte('started_at', from).order('started_at', { ascending: false }),
  ) ?? []) as Workout[];
  const rows = workouts.length
    ? ((check(await supabase.from('sets').select('workout_id,exercise_id').in('workout_id', workouts.map((w) => w.id))) ?? []) as {
        workout_id: string;
        exercise_id: string;
      }[])
    : [];
  const startOf = new Map(workouts.map((w) => [w.id, w.started_at]));
  const partOf = new Map(exercises.map((e) => [e.id, e.body_part]));
  const recentSets = rows
    .filter((r) => startOf.has(r.workout_id))
    .map((r) => ({ started_at: startOf.get(r.workout_id)!, body_part: partOf.get(r.exercise_id) ?? 'other' }));

  const ws0 = weekStart(now).getTime();
  const thisWeekCount = workouts.filter((w) => new Date(w.started_at).getTime() >= ws0).length;

  // 前回（終わった回）。直近の週に無ければ、もっと前から1件
  let lastW = workouts.find((w) => w.ended_at);
  if (!lastW) {
    const older = check(await supabase.from('workouts').select('id,started_at,ended_at').not('ended_at', 'is', null).order('started_at', { ascending: false }).limit(1));
    lastW = (older?.[0] as Workout | undefined) ?? undefined;
  }
  let last: HomeData['last'] = null;
  if (lastW) {
    const items = check(await supabase.from('workout_items').select('id').eq('workout_id', lastW.id));
    last = { workout: lastW, exercises: (items ?? []).length };
  }
  return { thisWeekCount, last, recentSets };
}

// ---------------------------------------------------------------------------
// 書く（すべて DB の関数）
// ---------------------------------------------------------------------------

async function rpc<T>(name: string, args: Record<string, unknown>): Promise<T> {
  return check(await supabase.rpc(name, args)) as T;
}

export const api = {
  startWorkout: () => rpc<string>('workout_start', {}),
  recordPast: (start: Date, end: Date) => rpc<string>('workout_record_past', { p_started_at: start.toISOString(), p_ended_at: end.toISOString() }),
  setTimes: (id: string, start: Date, end: Date | null) =>
    rpc<void>('workout_set_times', { p_workout_id: id, p_started_at: start.toISOString(), p_ended_at: end ? end.toISOString() : null }),
  finish: (id: string) => rpc<void>('workout_finish', { p_workout_id: id }),
  deleteWorkout: (id: string) => rpc<void>('workout_delete', { p_workout_id: id }),
  addItem: (workoutId: string, exerciseId: string) => rpc<string>('item_add', { p_workout_id: workoutId, p_exercise_id: exerciseId }),
  deleteItem: (itemId: string) => rpc<void>('item_delete', { p_item_id: itemId }),
  addSet: (itemId: string, v: SetValue) => rpc<string>('set_add', { p_item_id: itemId, p_weight: v.weight, p_reps: v.reps }),
  updateSet: (setId: string, v: SetValue) => rpc<void>('set_update', { p_set_id: setId, p_weight: v.weight, p_reps: v.reps }),
  deleteSet: (setId: string) => rpc<void>('set_delete', { p_set_id: setId }),
  saveExercise: (name: string, part: BodyPart, step: number, isBodyweight: boolean) =>
    rpc<string>('exercise_save', { p_id: null, p_name: name, p_body_part: part, p_weight_step: step, p_is_bodyweight: isBodyweight, p_hidden: false }),
};

/** エラーを画面に出す文にする */
export function messageOf(e: unknown): string {
  if (e instanceof ApiError) return e.message;
  if (e instanceof Error && e.message.includes('fetch')) return '通信できませんでした。電波のよいところで、もう一度押してください。';
  return e instanceof Error ? e.message : String(e);
}
