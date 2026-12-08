// 筋トレの記録の計算（画面から切り離してテストする）。仕様 §2・§3.2〜3.5。

export type BodyPart = 'chest' | 'back' | 'legs' | 'shoulders' | 'arms' | 'abs' | 'other';

export const BODY_PARTS: { id: BodyPart; label: string }[] = [
  { id: 'chest', label: '胸' },
  { id: 'back', label: '背中' },
  { id: 'legs', label: '脚' },
  { id: 'shoulders', label: '肩' },
  { id: 'arms', label: '腕' },
  { id: 'abs', label: 'お腹' },
  { id: 'other', label: 'その他' },
];

export function partLabel(p: string): string {
  return BODY_PARTS.find((b) => b.id === p)?.label ?? 'その他';
}

export type Exercise = {
  id: string;
  name: string;
  body_part: BodyPart;
  weight_step: number;
  is_bodyweight: boolean;
  hidden: boolean;
  use_count: number;
  last_used_at: string | null;
};

/** 重さ（kg。自重の種目は null）と回数 */
export type SetValue = { weight: number | null; reps: number };

// ---------------------------------------------------------------------------
// 値の表示と読み取り
// ---------------------------------------------------------------------------

/** 47.5 → "47.5"、60 → "60"（小数は 2 桁まで） */
export function formatWeight(w: number): string {
  return String(Math.round(w * 100) / 100);
}

/** "47.5 kg × 10"、自重は "自重 × 20" */
export function formatSet(s: SetValue): string {
  return s.weight === null ? `自重 × ${s.reps}` : `${formatWeight(s.weight)} kg × ${s.reps}`;
}

/** 全角の数字・小数点・カンマを半角にする */
function toHalfWidth(raw: string): string {
  return raw
    .replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
    .replace(/[．。，,]/g, '.')
    .trim();
}

/** 入れた重さを読む（0〜1000 kg）。読めなければ null */
export function parseWeight(raw: string): number | null {
  const s = toHalfWidth(raw);
  if (!/^\d+(\.\d+)?$/.test(s)) return null;
  const n = Math.round(Number(s) * 100) / 100;
  return n >= 0 && n <= 1000 ? n : null;
}

/** 入れた回数を読む（1〜200 の整数）。読めなければ null */
export function parseReps(raw: string): number | null {
  const s = toHalfWidth(raw);
  if (!/^\d+$/.test(s)) return null;
  const n = Number(s);
  return n >= 1 && n <= 200 ? n : null;
}

/** ＋−で重さを動かす（0 より下にはしない） */
export function stepWeight(w: number, delta: number): number {
  return Math.min(1000, Math.max(0, Math.round((w + delta) * 100) / 100));
}

/** ＋−で回数を動かす（1〜200） */
export function stepReps(r: number, delta: number): number {
  return Math.min(200, Math.max(1, r + delta));
}

// ---------------------------------------------------------------------------
// 次のセットの最初の値と「上げどき」（§3.3）
// ---------------------------------------------------------------------------

/** 1セットの回数の上の目安（8〜12 回。§2） */
export const TOP_REPS = 12;

/** 前回、その種目の全セットで 12 回に届いていたら上げどき（自重の種目は除く） */
export function isTimeToRaise(prev: SetValue[], isBodyweight: boolean): boolean {
  return !isBodyweight && prev.length > 0 && prev.every((s) => s.reps >= TOP_REPS);
}

/** 初めての種目の最初の値 */
export const FIRST_VALUE = { weight: 20, reps: 10 };

/**
 * 次のセットの欄に最初から入れる値。
 * - 前回の同じ番目のセットがあればそれ（上げどきなら重さを 1 段上げる）
 * - 無ければ今日の最後のセット、それも無ければ前回の最後のセット（上げどきなら 1 段上げる）
 * - どれも無ければ 20 kg × 10（自重は 10 回）
 */
export function nextSetValue(prev: SetValue[], today: SetValue[], ex: Pick<Exercise, 'weight_step' | 'is_bodyweight'>): SetValue {
  const raise = isTimeToRaise(prev, ex.is_bodyweight);
  const fromPrev = (s: SetValue): SetValue => ({
    weight: ex.is_bodyweight ? null : raise && s.weight !== null ? stepWeight(s.weight, ex.weight_step) : s.weight ?? FIRST_VALUE.weight,
    reps: s.reps,
  });
  const same = prev[today.length];
  if (same) return fromPrev(same);
  const lastToday = today[today.length - 1];
  if (lastToday) return { weight: ex.is_bodyweight ? null : lastToday.weight ?? FIRST_VALUE.weight, reps: lastToday.reps };
  const lastPrev = prev[prev.length - 1];
  if (lastPrev) return fromPrev(lastPrev);
  return { weight: ex.is_bodyweight ? null : FIRST_VALUE.weight, reps: FIRST_VALUE.reps };
}

/** 今日のセットと前回の同じ番目のセットを比べたひとこと */
export function compareWithPrev(now: SetValue, prev: SetValue | undefined): string {
  if (!prev) return '';
  const a = (now.weight ?? 0) * now.reps;
  const b = (prev.weight ?? 0) * prev.reps;
  if (now.weight === null && prev.weight === null) {
    return now.reps > prev.reps ? '前回より上' : now.reps === prev.reps ? '前回と同じ' : '';
  }
  return a > b ? '前回より上' : a === b ? '前回と同じ' : '';
}

// ---------------------------------------------------------------------------
// まとめ（終了の画面。§3.5）
// ---------------------------------------------------------------------------

/** 量：重さ × 回数の合計（自重は 0 として数える。§9 の言葉） */
export function volume(sets: SetValue[]): number {
  return Math.round(sets.reduce((sum, s) => sum + (s.weight ?? 0) * s.reps, 0) * 100) / 100;
}

/** いちばん良いセット：重い方、同じ重さなら回数の多い方（自重は回数） */
export function bestSet(sets: SetValue[]): SetValue | null {
  let best: SetValue | null = null;
  for (const s of sets) {
    if (!best || isBetter(s, best)) best = s;
  }
  return best;
}

function isBetter(a: SetValue, b: SetValue): boolean {
  const aw = a.weight ?? -1;
  const bw = b.weight ?? -1;
  return aw > bw || (aw === bw && a.reps > b.reps);
}

export type PersonalBest = { exerciseId: string; now: SetValue; before: SetValue };

/**
 * 自己ベストの更新：この回のいちばん良いセットが、ほかの回のいちばん良いセットを超えたもの。
 * ほかの回で一度もしていない種目（初めて）は数えない。
 */
export function personalBests(
  thisSets: { exercise_id: string; weight: number | null; reps: number }[],
  otherSets: { exercise_id: string; weight: number | null; reps: number }[],
): PersonalBest[] {
  const group = (rows: typeof thisSets) => {
    const m = new Map<string, SetValue[]>();
    for (const r of rows) m.set(r.exercise_id, [...(m.get(r.exercise_id) ?? []), { weight: r.weight, reps: r.reps }]);
    return m;
  };
  const mine = group(thisSets);
  const others = group(otherSets);
  const out: PersonalBest[] = [];
  for (const [exerciseId, sets] of mine) {
    const now = bestSet(sets);
    const before = bestSet(others.get(exerciseId) ?? []);
    if (now && before && isBetter(now, before)) out.push({ exerciseId, now, before });
  }
  return out;
}

// ---------------------------------------------------------------------------
// 種目を選ぶ（§3.4）
// ---------------------------------------------------------------------------

/** 探すときの文字の揃え：小文字・カタカナをひらがな・空白を取る */
export function searchKey(s: string): string {
  return s
    .toLowerCase()
    .replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60))
    .replace(/\s+/g, '');
}

/**
 * 選ぶ一覧：隠した種目は出さない。部位と名前で絞る。
 * 並びは、今日まだやっていないもの → よく使う順 → 最近使った順 → 名前。今日もうやった種目は下へ。
 */
export function sortForPick(exercises: Exercise[], doneToday: Set<string>, part: BodyPart | 'all', query: string): Exercise[] {
  const q = searchKey(query);
  return exercises
    .filter((e) => !e.hidden)
    .filter((e) => part === 'all' || e.body_part === part)
    .filter((e) => !q || searchKey(e.name).includes(q))
    .sort((a, b) => {
      const da = doneToday.has(a.id) ? 1 : 0;
      const db = doneToday.has(b.id) ? 1 : 0;
      if (da !== db) return da - db;
      if (a.use_count !== b.use_count) return b.use_count - a.use_count;
      const la = a.last_used_at ?? '';
      const lb = b.last_used_at ?? '';
      if (la !== lb) return la < lb ? 1 : -1;
      return a.name.localeCompare(b.name, 'ja');
    });
}

// ---------------------------------------------------------------------------
// 時刻（日本時間で表す。§3.3 の経過時間・開始の時刻）
// ---------------------------------------------------------------------------

const JST = 9 * 60 * 60 * 1000;
const WEEKDAYS = ['日', '月', '火', '水', '木', '金', '土'];
const pad = (n: number) => String(n).padStart(2, '0');

function jst(d: Date | string): Date {
  return new Date(new Date(d).getTime() + JST);
}

/** "18:02" */
export function timeLabel(d: Date | string): string {
  const j = jst(d);
  return `${pad(j.getUTCHours())}:${pad(j.getUTCMinutes())}`;
}

/** "12/6（日）" */
export function shortDateLabel(d: Date | string): string {
  const j = jst(d);
  return `${j.getUTCMonth() + 1}/${j.getUTCDate()}（${WEEKDAYS[j.getUTCDay()]}）`;
}

/** 経過時間 "23:41"（1 時間を超えたら "1:02:03"） */
export function elapsedLabel(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
}

/** 何分か（切り捨て） */
export function minutesBetween(start: Date | string, end: Date | string): number {
  return Math.max(0, Math.floor((new Date(end).getTime() - new Date(start).getTime()) / 60000));
}

/** 日付の欄の値 "2026-12-06"（日本時間） */
export function toDateInput(d: Date | string): string {
  const j = jst(d);
  return `${j.getUTCFullYear()}-${pad(j.getUTCMonth() + 1)}-${pad(j.getUTCDate())}`;
}

/** 時刻の欄の値 "18:02"（日本時間） */
export function toTimeInput(d: Date | string): string {
  return timeLabel(d);
}

/** 日付と時刻の欄（日本時間）から時刻を作る。読めなければ null */
export function fromInputs(date: string, time: string): Date | null {
  const dm = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  const tm = /^(\d{1,2}):(\d{2})/.exec(time);
  if (!dm || !tm) return null;
  const ms = Date.UTC(Number(dm[1]), Number(dm[2]) - 1, Number(dm[3]), Number(tm[1]), Number(tm[2])) - JST;
  return Number.isNaN(ms) ? null : new Date(ms);
}

/** 終わりの時刻が始まりより前なら、日をまたいだとみなして 1 日足す（23:30〜0:20 など） */
export function endAfterStart(start: Date, end: Date): Date {
  return end.getTime() < start.getTime() ? new Date(end.getTime() + 24 * 60 * 60 * 1000) : end;
}

// ---------------------------------------------------------------------------
// ホームの今週（§3.2）
// ---------------------------------------------------------------------------

/** 日本時間の週の始まり（月曜 0:00） */
export function weekStart(d: Date): Date {
  const j = jst(d);
  const day = (j.getUTCDay() + 6) % 7; // 月曜 = 0
  const ms = Date.UTC(j.getUTCFullYear(), j.getUTCMonth(), j.getUTCDate() - day) - JST;
  return new Date(ms);
}

/** 部位の見落としを見る週の数 */
export const MISSING_WEEKS = 4;

/**
 * 今週まだの部位：今週 0 セットの部位と、何週続けて 0 か（最大 MISSING_WEEKS）。
 * 「その他」は数えない。並びは続けて 0 の週が長い順。
 */
export function missingParts(sets: { started_at: string; body_part: string }[], now: Date): { part: BodyPart; weeks: number }[] {
  const start = weekStart(now).getTime();
  const week = 7 * 24 * 60 * 60 * 1000;
  const out: { part: BodyPart; weeks: number }[] = [];
  for (const { id } of BODY_PARTS) {
    if (id === 'other') continue;
    let weeks = 0;
    for (let w = 0; w < MISSING_WEEKS; w++) {
      const from = start - w * week;
      const to = from + week;
      const any = sets.some((s) => s.body_part === id && new Date(s.started_at).getTime() >= from && new Date(s.started_at).getTime() < to);
      if (any) break;
      weeks++;
    }
    if (weeks > 0) out.push({ part: id, weeks });
  }
  return out.sort((a, b) => b.weeks - a.weeks);
}
