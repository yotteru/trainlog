import { describe, expect, it } from 'vitest';
import {
  compareWithPrev,
  elapsedLabel,
  endAfterStart,
  formatSet,
  fromInputs,
  isTimeToRaise,
  missingParts,
  nextSetValue,
  parseReps,
  parseWeight,
  personalBests,
  searchKey,
  shortDateLabel,
  sortForPick,
  stepWeight,
  timeLabel,
  toDateInput,
  volume,
  weekStart,
  type Exercise,
} from './workout';

const barbell = { weight_step: 2.5, is_bodyweight: false };
const bodyweight = { weight_step: 2.5, is_bodyweight: true };

describe('値の表示と読み取り', () => {
  it('セットを表示する', () => {
    expect(formatSet({ weight: 47.5, reps: 10 })).toBe('47.5 kg × 10');
    expect(formatSet({ weight: 60, reps: 8 })).toBe('60 kg × 8');
    expect(formatSet({ weight: null, reps: 20 })).toBe('自重 × 20');
  });
  it('重さを読む（全角・カンマも）', () => {
    expect(parseWeight('47.5')).toBe(47.5);
    expect(parseWeight('４７．５')).toBe(47.5);
    expect(parseWeight('47,5')).toBe(47.5);
    expect(parseWeight('0')).toBe(0);
    expect(parseWeight('')).toBeNull();
    expect(parseWeight('-1')).toBeNull();
    expect(parseWeight('1001')).toBeNull();
    expect(parseWeight('abc')).toBeNull();
  });
  it('回数を読む（1〜200 の整数）', () => {
    expect(parseReps('10')).toBe(10);
    expect(parseReps('１２')).toBe(12);
    expect(parseReps('0')).toBeNull();
    expect(parseReps('201')).toBeNull();
    expect(parseReps('8.5')).toBeNull();
  });
  it('＋−で重さを動かしても 0 より下にならない', () => {
    expect(stepWeight(47.5, 2.5)).toBe(50);
    expect(stepWeight(1, -2.5)).toBe(0);
    expect(stepWeight(0.1, 0.2)).toBe(0.3);
  });
});

describe('上げどきと次のセットの値（§3.3）', () => {
  it('前回の全セットで 12 回に届いていたら上げどき', () => {
    expect(isTimeToRaise([{ weight: 45, reps: 12 }, { weight: 45, reps: 12 }], false)).toBe(true);
    expect(isTimeToRaise([{ weight: 45, reps: 12 }, { weight: 45, reps: 11 }], false)).toBe(false);
    expect(isTimeToRaise([], false)).toBe(false);
    expect(isTimeToRaise([{ weight: null, reps: 20 }], true)).toBe(false);
  });
  it('前回の同じ番目のセットの値が入る', () => {
    const prev = [{ weight: 45, reps: 10 }, { weight: 45, reps: 9 }];
    expect(nextSetValue(prev, [], barbell)).toEqual({ weight: 45, reps: 10 });
    expect(nextSetValue(prev, [{ weight: 45, reps: 10 }], barbell)).toEqual({ weight: 45, reps: 9 });
  });
  it('前回より多くセットをするときは、今日の最後のセットの値', () => {
    const prev = [{ weight: 45, reps: 10 }];
    expect(nextSetValue(prev, [{ weight: 47.5, reps: 8 }], barbell)).toEqual({ weight: 47.5, reps: 8 });
  });
  it('上げどきなら、重さを 1 段（種目の幅）上げておく', () => {
    const prev = [{ weight: 45, reps: 12 }, { weight: 45, reps: 12 }];
    expect(nextSetValue(prev, [], barbell)).toEqual({ weight: 47.5, reps: 12 });
    expect(nextSetValue(prev, [], { weight_step: 5, is_bodyweight: false })).toEqual({ weight: 50, reps: 12 });
  });
  it('初めての種目は 20 kg × 10、自重は回数だけ', () => {
    expect(nextSetValue([], [], barbell)).toEqual({ weight: 20, reps: 10 });
    expect(nextSetValue([], [], bodyweight)).toEqual({ weight: null, reps: 10 });
    expect(nextSetValue([{ weight: null, reps: 20 }], [], bodyweight)).toEqual({ weight: null, reps: 20 });
  });
  it('前回と比べたひとこと', () => {
    expect(compareWithPrev({ weight: 47.5, reps: 10 }, { weight: 45, reps: 10 })).toBe('前回より上');
    expect(compareWithPrev({ weight: 45, reps: 10 }, { weight: 45, reps: 10 })).toBe('前回と同じ');
    expect(compareWithPrev({ weight: 45, reps: 8 }, { weight: 45, reps: 10 })).toBe('');
    expect(compareWithPrev({ weight: null, reps: 21 }, { weight: null, reps: 20 })).toBe('前回より上');
    expect(compareWithPrev({ weight: 45, reps: 10 }, undefined)).toBe('');
  });
});

describe('まとめ（§3.5）', () => {
  it('量は重さ × 回数の合計（自重は 0）', () => {
    expect(volume([{ weight: 60, reps: 8 }, { weight: 62.5, reps: 8 }, { weight: null, reps: 20 }])).toBe(980);
  });
  it('自己ベストの更新：重さが上、または同じ重さで回数が上', () => {
    const now = [
      { exercise_id: 'bench', weight: 62.5, reps: 8 },
      { exercise_id: 'bench', weight: 60, reps: 10 },
      { exercise_id: 'row', weight: 45, reps: 11 },
      { exercise_id: 'curl', weight: 10, reps: 12 },
      { exercise_id: 'new', weight: 30, reps: 10 },
    ];
    const others = [
      { exercise_id: 'bench', weight: 60, reps: 8 },
      { exercise_id: 'row', weight: 45, reps: 10 },
      { exercise_id: 'curl', weight: 12, reps: 8 },
    ];
    expect(personalBests(now, others)).toEqual([
      { exerciseId: 'bench', now: { weight: 62.5, reps: 8 }, before: { weight: 60, reps: 8 } },
      { exerciseId: 'row', now: { weight: 45, reps: 11 }, before: { weight: 45, reps: 10 } },
    ]);
  });
});

describe('種目を選ぶ（§3.4）', () => {
  const ex = (id: string, name: string, part: Exercise['body_part'], use: number, last: string | null, hidden = false): Exercise => ({
    id, name, body_part: part, weight_step: 2.5, is_bodyweight: false, hidden, use_count: use, last_used_at: last,
  });
  const list = [
    ex('a', 'ベンチプレス', 'chest', 26, '2026-12-06'),
    ex('b', 'ショルダープレス', 'shoulders', 24, '2026-12-04'),
    ex('c', 'スクワット', 'legs', 15, '2026-11-27'),
    ex('d', 'レッグプレス', 'legs', 15, '2026-11-30'),
    ex('e', '昔の種目', 'other', 50, null, true),
  ];
  it('よく使う順、同じなら最近使った順。隠した種目は出さない', () => {
    expect(sortForPick(list, new Set(), 'all', '').map((e) => e.id)).toEqual(['a', 'b', 'd', 'c']);
  });
  it('今日もうやった種目は下へ', () => {
    expect(sortForPick(list, new Set(['a']), 'all', '').map((e) => e.id)).toEqual(['b', 'd', 'c', 'a']);
  });
  it('部位と名前（ひらがな・カタカナどちらでも）で絞る', () => {
    expect(sortForPick(list, new Set(), 'legs', '').map((e) => e.id)).toEqual(['d', 'c']);
    expect(sortForPick(list, new Set(), 'all', 'ぷれす').map((e) => e.id)).toEqual(['a', 'b', 'd']);
    expect(searchKey('ベンチ プレス')).toBe('べんちぷれす');
  });
});

describe('時刻（日本時間）', () => {
  it('時刻と日付を出す', () => {
    const d = new Date('2026-12-06T09:02:00Z'); // 日本時間 18:02
    expect(timeLabel(d)).toBe('18:02');
    expect(shortDateLabel(d)).toBe('12/6（日）');
    expect(toDateInput(new Date('2026-12-06T15:30:00Z'))).toBe('2026-12-07');
  });
  it('経過時間', () => {
    expect(elapsedLabel(23 * 60_000 + 41_000)).toBe('23:41');
    expect(elapsedLabel(3_723_000)).toBe('1:02:03');
    expect(elapsedLabel(-5)).toBe('0:00');
  });
  it('日付と時刻の欄から時刻を作る', () => {
    expect(fromInputs('2026-12-06', '18:02')?.toISOString()).toBe('2026-12-06T09:02:00.000Z');
    expect(fromInputs('', '18:02')).toBeNull();
  });
  it('終わりが始まりより前なら日をまたいだとみなす', () => {
    const s = fromInputs('2026-12-06', '23:30')!;
    const e = fromInputs('2026-12-06', '00:20')!;
    expect(endAfterStart(s, e).toISOString()).toBe('2026-12-06T15:20:00.000Z');
  });
});

describe('今週（§3.2）', () => {
  it('週の始まりは日本時間の月曜 0:00', () => {
    // 2026-12-09（水）2:06 日本時間
    expect(weekStart(new Date('2026-12-08T17:06:00Z')).toISOString()).toBe('2026-12-06T15:00:00.000Z');
  });
  it('今週まだの部位と、何週続けて 0 か', () => {
    const now = new Date('2026-12-09T03:00:00Z'); // 12/9（水）
    const sets = [
      { started_at: '2026-12-08T09:00:00Z', body_part: 'chest' }, // 今週
      { started_at: '2026-12-02T09:00:00Z', body_part: 'back' }, // 先週
      { started_at: '2026-11-25T09:00:00Z', body_part: 'legs' }, // 2 週前
    ];
    const r = missingParts(sets, now);
    expect(r.find((x) => x.part === 'chest')).toBeUndefined();
    expect(r.find((x) => x.part === 'back')).toEqual({ part: 'back', weeks: 1 });
    expect(r.find((x) => x.part === 'legs')).toEqual({ part: 'legs', weeks: 2 });
    expect(r.find((x) => x.part === 'arms')).toEqual({ part: 'arms', weeks: 4 });
    expect(r.some((x) => (x.part as string) === 'other')).toBe(false);
    expect(r[0].weeks).toBe(4);
  });
});
