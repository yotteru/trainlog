import { beforeAll, describe, expect, it } from 'vitest';
import { asRole, asUser, createUser, freshDb, one, readSql, type Db } from './harness';

const A = '00000000-0000-0000-0000-00000000000a';
const B = '00000000-0000-0000-0000-00000000000b';
const OUTSIDER = '00000000-0000-0000-0000-0000000000cc'; // ログインできるが登録していない人

async function rejects(p: Promise<unknown>, code?: string) {
  let err: unknown;
  try {
    await p;
  } catch (e) {
    err = e;
  }
  expect(err, 'エラーになるはず').toBeTruthy();
  if (code) expect((err as { code?: string }).code).toBe(code);
}

/** 種目を作って id を返す */
function addExercise(db: Db, name: string, part = 'chest', bodyweight = false) {
  return one<string>(db, 'select trainlog.exercise_save(null, $1, $2, 2.5, $3, false)', [name, part, bodyweight]);
}

describe('入れる・消す', () => {
  it('2つのスキーマだけを作り、public とほかのアプリには何も作らない', async () => {
    const db = await freshDb();
    const schemas = await db.query<{ nspname: string }>(
      "select nspname from pg_namespace where nspname like 'trainlog%' order by 1",
    );
    expect(schemas.rows.map((r) => r.nspname)).toEqual(['trainlog', 'trainlog_private']);
    const pub = await db.query("select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relname <> 'shiori_notes' and c.relname not like 'shiori_notes%'");
    expect(pub.rows).toEqual([]);
    const pubFn = await db.query("select p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public'");
    expect(pubFn.rows).toEqual([]);
    expect(await one(db, 'select count(*)::int from zanryo.entries')).toBe(1);
  });

  it('01 をもう一度流すと、何も変えずに止まる', async () => {
    const db = await freshDb();
    await rejects(db.exec(readSql('01_schema.sql')));
    expect(await one(db, "select count(*)::int from pg_namespace where nspname like 'trainlog%'")).toBe(2);
  });

  it('99 で消すと trainlog だけが消え、zanryo は残る', async () => {
    const db = await freshDb();
    await db.exec(readSql('99_uninstall.sql'));
    expect(await one(db, "select count(*)::int from pg_namespace where nspname like 'trainlog%'")).toBe(0);
    expect(await one(db, 'select count(*)::int from zanryo.entries')).toBe(1);
  });

  it('00（確認）は読むだけで、入れたあとは NG を出す', async () => {
    const db = await freshDb();
    const r = await db.query<{ result: string }>(readSql('00_check_before_install.sql'));
    expect(r.rows[0].result).toMatch(/^NG/);
    expect(r.rows[1].result).toBe('OK');
  });
});

describe('使える人だけ', () => {
  let db: Db;
  beforeAll(async () => {
    db = await freshDb();
    await createUser(db, A);
    await createUser(db, OUTSIDER, { member: false });
    await asUser(db, A, async () => {
      const ex = await addExercise(db, 'ベンチプレス');
      const w = await one<string>(db, 'select trainlog.workout_start()');
      const item = await one<string>(db, 'select trainlog.item_add($1, $2)', [w, ex]);
      await db.query('select trainlog.set_add($1, 60, 10)', [item]);
    });
  });

  it('ログインしていない人（anon）は、ビューも関数も使えない', async () => {
    await asRole(db, 'anon', async () => {
      await rejects(db.query('select * from trainlog.exercises'), '42501');
      await rejects(db.query('select trainlog.is_member()'), '42501');
      await rejects(db.query('select * from trainlog_private.sets'), '42501');
    });
  });

  it('登録していない人は、何も見えず、書けない', async () => {
    await asUser(db, OUTSIDER, async () => {
      expect(await one(db, 'select trainlog.is_member()')).toBe(false);
      expect((await db.query('select * from trainlog.exercises')).rows).toEqual([]);
      expect((await db.query('select * from trainlog.sets')).rows).toEqual([]);
      expect((await db.query('select * from trainlog_private.workouts')).rows).toEqual([]);
      await rejects(db.query("select trainlog.exercise_save(null, 'スクワット', 'legs')"), '42501');
      await rejects(db.query('select trainlog.workout_start()'), '42501');
      await rejects(db.query('select * from trainlog_private.members'), '42501');
    });
  });

  it('登録した人は is_member が true', async () => {
    await asUser(db, A, async () => {
      expect(await one(db, 'select trainlog.is_member()')).toBe(true);
    });
  });

  it('テーブルへ直接は書けない（関数経由だけ）', async () => {
    await asUser(db, A, async () => {
      await rejects(
        db.query("insert into trainlog_private.exercises (user_id, name, body_part) values ($1, 'x', 'chest')", [A]),
        '42501',
      );
      await rejects(db.query('update trainlog_private.sets set reps = 99'), '42501');
      await rejects(db.query('delete from trainlog_private.workouts'), '42501');
      await rejects(db.query("insert into trainlog_private.members (user_id) values ($1)", [OUTSIDER]), '42501');
    });
  });

  it('内部の関数は呼べない', async () => {
    await asUser(db, A, async () => {
      await rejects(db.query('select trainlog_private.require_member()'), '42501');
      await rejects(db.query('select trainlog_private.own_workout($1, $1)', [A]), '42501');
    });
  });
});

describe('ほかの人のデータ', () => {
  let db: Db;
  let bWorkout: string, bExercise: string, bItem: string, bSet: string;
  beforeAll(async () => {
    db = await freshDb();
    await createUser(db, A);
    await createUser(db, B);
    await asUser(db, B, async () => {
      bExercise = await addExercise(db, 'デッドリフト', 'back');
      bWorkout = await one<string>(db, 'select trainlog.workout_start()');
      bItem = await one<string>(db, 'select trainlog.item_add($1, $2)', [bWorkout, bExercise]);
      bSet = await one<string>(db, 'select trainlog.set_add($1, 100, 8)', [bItem]);
    });
  });

  it('見えない', async () => {
    await asUser(db, A, async () => {
      for (const v of ['exercises', 'workouts', 'workout_items', 'sets']) {
        expect((await db.query(`select * from trainlog.${v}`)).rows).toEqual([]);
        expect((await db.query(`select * from trainlog_private.${v}`)).rows).toEqual([]);
      }
      expect((await db.query('select * from trainlog.previous_sets($1)', [bExercise])).rows).toEqual([]);
    });
  });

  it('直せない・消せない・使えない', async () => {
    await asUser(db, A, async () => {
      const mine = await addExercise(db, 'ベンチプレス');
      const w = await one<string>(db, 'select trainlog.workout_start()');
      await rejects(db.query('select trainlog.item_add($1, $2)', [bWorkout, mine]), 'P0002');
      await rejects(db.query('select trainlog.item_add($1, $2)', [w, bExercise]), 'P0002');
      await rejects(db.query('select trainlog.set_add($1, 50, 10)', [bItem]), 'P0002');
      await rejects(db.query('select trainlog.set_update($1, 50, 10)', [bSet]), 'P0002');
      await rejects(db.query('select trainlog.set_delete($1)', [bSet]), 'P0002');
      await rejects(db.query('select trainlog.item_delete($1)', [bItem]), 'P0002');
      await rejects(db.query('select trainlog.workout_finish($1)', [bWorkout]), 'P0002');
      await rejects(db.query('select trainlog.workout_delete($1)', [bWorkout]), 'P0002');
      await rejects(db.query("select trainlog.workout_set_times($1, now() - interval '1 hour', null)", [bWorkout]), 'P0002');
      await rejects(db.query("select trainlog.exercise_save($1, '乗っ取り', 'back')", [bExercise]), 'P0002');
      await rejects(db.query('select * from trainlog.previous_sets($1, $2)', [mine, bWorkout]), 'P0002');
    });
    await asUser(db, B, async () => {
      expect(await one(db, 'select reps from trainlog.sets where id = $1', [bSet])).toBe(8);
      expect(await one(db, 'select name from trainlog.exercises where id = $1', [bExercise])).toBe('デッドリフト');
    });
  });

  it('同じ名前の種目は人ごとに別に作れる', async () => {
    await asUser(db, A, async () => {
      await expect(addExercise(db, 'デッドリフト', 'back')).resolves.toBeTruthy();
    });
  });
});

describe('記録の流れ', () => {
  let db: Db;
  beforeAll(async () => {
    db = await freshDb();
    await createUser(db, A);
  });

  it('種目：登録・直す・同じ名前は不可・値の確かめ', async () => {
    await asUser(db, A, async () => {
      const id = await addExercise(db, '  ラットプルダウン  ', 'back');
      expect(await one(db, 'select name from trainlog.exercises where id = $1', [id])).toBe('ラットプルダウン');
      await rejects(addExercise(db, 'ラットプルダウン', 'back'), '23505');
      await rejects(db.query("select trainlog.exercise_save(null, '', 'back')"), '22023');
      await rejects(db.query("select trainlog.exercise_save(null, 'x', 'neck')"), '22023');
      await rejects(db.query("select trainlog.exercise_save(null, 'x', 'back', 0)"), '22023');
      await db.query("select trainlog.exercise_save($1, 'ラットプルダウン', 'back', 5, false, true)", [id]);
      const r = await db.query<{ weight_step: string; hidden: boolean }>(
        'select weight_step, hidden from trainlog.exercises where id = $1', [id]);
      expect(Number(r.rows[0].weight_step)).toBe(5);
      expect(r.rows[0].hidden).toBe(true);
    });
  });

  it('始める：記録中の回は1つだけ（二度押しでも同じ回）・終える', async () => {
    await asUser(db, A, async () => {
      const w1 = await one<string>(db, 'select trainlog.workout_start()');
      const w2 = await one<string>(db, 'select trainlog.workout_start()');
      expect(w2).toBe(w1);
      expect(await one(db, 'select count(*)::int from trainlog.workouts where ended_at is null')).toBe(1);
      await db.query('select trainlog.workout_finish($1)', [w1]);
      await db.query('select trainlog.workout_finish($1)', [w1]); // 二度押しでも大丈夫
      expect(await one(db, 'select count(*)::int from trainlog.workouts where ended_at is null')).toBe(0);
      const w3 = await one<string>(db, 'select trainlog.workout_start()');
      expect(w3).not.toBe(w1);
      await db.query('select trainlog.workout_finish($1)', [w3]);
      await rejects(db.query("select trainlog.workout_start(now() + interval '1 hour')"), '22023');
    });
  });

  it('あとから記録・時刻を直す：おかしな時刻は入らない', async () => {
    await asUser(db, A, async () => {
      const w = await one<string>(db,
        "select trainlog.workout_record_past(now() - interval '1 day 1 hour', now() - interval '1 day')");
      expect(await one(db, 'select ended_at is not null from trainlog.workouts where id = $1', [w])).toBe(true);
      await rejects(db.query("select trainlog.workout_record_past(now() - interval '1 hour', now() - interval '2 hours')"), '22023');
      await rejects(db.query("select trainlog.workout_record_past(now(), now() + interval '1 hour')"), '22023');
      await rejects(db.query("select trainlog.workout_record_past(now() - interval '8 hours', now())"), '22023');
      await rejects(db.query('select trainlog.workout_set_times($1, now() - interval \'1 day 2 hours\', null)', [w]), '22023');
      await db.query("select trainlog.workout_set_times($1, now() - interval '1 day 2 hours', now() - interval '1 day')", [w]);
    });
  });

  it('セット：記録・直す・消す（順番を詰める）、自重と回数の確かめ', async () => {
    await asUser(db, A, async () => {
      const bench = await addExercise(db, 'ベンチプレス');
      const crunch = await addExercise(db, 'クランチ', 'abs', true);
      const w = await one<string>(db, 'select trainlog.workout_start()');
      const i1 = await one<string>(db, 'select trainlog.item_add($1, $2)', [w, bench]);
      const i2 = await one<string>(db, 'select trainlog.item_add($1, $2)', [w, crunch]);
      expect(await one(db, 'select position from trainlog.workout_items where id = $1', [i2])).toBe(2);

      const s1 = await one<string>(db, 'select trainlog.set_add($1, 60, 10)', [i1]);
      const s2 = await one<string>(db, 'select trainlog.set_add($1, 60, 9)', [i1]);
      const s3 = await one<string>(db, 'select trainlog.set_add($1, 60, 8)', [i1]);
      await rejects(db.query('select trainlog.set_add($1, 60, 0)', [i1]), '22023');
      await rejects(db.query('select trainlog.set_add($1, null, 10)', [i1]), '22023');
      await rejects(db.query('select trainlog.set_add($1, -1, 10)', [i1]), '22023');
      await rejects(db.query('select trainlog.set_add($1, 10, 20)', [i2]), '22023'); // 自重に重さ
      await db.query('select trainlog.set_add($1, null, 20)', [i2]);

      await db.query('select trainlog.set_update($1, 62.5, 10)', [s2]);
      await db.query('select trainlog.set_delete($1)', [s1]);
      const r = await db.query<{ id: string; position: number; weight: string; reps: number }>(
        'select id, position, weight, reps from trainlog.sets where item_id = $1 order by position', [i1]);
      expect(r.rows.map((x) => [x.id, x.position, Number(x.weight), x.reps])).toEqual([
        [s2, 1, 62.5, 10],
        [s3, 2, 60, 8],
      ]);

      await db.query('select trainlog.item_delete($1)', [i1]);
      expect(await one(db, 'select position from trainlog.workout_items where id = $1', [i2])).toBe(1);
      expect(await one(db, 'select count(*)::int from trainlog.sets where item_id = $1', [i1])).toBe(0);
      await db.query('select trainlog.workout_finish($1)', [w]);
    });
  });

  it('前回の値：今の回より前のいちばん新しい回から。消した回は含めない', async () => {
    await asUser(db, A, async () => {
      const ex = await addExercise(db, 'ショルダープレス', 'shoulders');
      const rec = async (daysAgo: number, sets: [number, number][]) => {
        const w = await one<string>(db,
          `select trainlog.workout_record_past(now() - interval '${daysAgo} days 1 hour', now() - interval '${daysAgo} days')`);
        const i = await one<string>(db, 'select trainlog.item_add($1, $2)', [w, ex]);
        for (const [kg, n] of sets) await db.query('select trainlog.set_add($1, $2, $3)', [i, kg, n]);
        return w;
      };
      await rec(10, [[15, 12], [15, 12], [15, 12]]);
      const mid = await rec(5, [[17.5, 10], [17.5, 9]]);
      const latest = await rec(1, [[20, 8]]);

      const now = await one<string>(db, 'select trainlog.workout_start()');
      const prev = await db.query<{ workout_id: string; weight: string; reps: number }>(
        'select * from trainlog.previous_sets($1, $2)', [ex, now]);
      expect(prev.rows.map((r) => [r.workout_id, Number(r.weight), r.reps])).toEqual([[latest, 20, 8]]);

      // 古い回を直しているときは、それより前の回が出る
      const beforeMid = await db.query<{ weight: string }>('select * from trainlog.previous_sets($1, $2)', [ex, mid]);
      expect(beforeMid.rows.map((r) => Number(r.weight))).toEqual([15, 15, 15]);

      await db.query('select trainlog.workout_delete($1)', [latest]);
      const afterDelete = await db.query<{ workout_id: string; reps: number }>(
        'select * from trainlog.previous_sets($1, $2)', [ex, now]);
      expect(afterDelete.rows.map((r) => [r.workout_id, r.reps])).toEqual([[mid, 10], [mid, 9]]);
      expect(await one(db, 'select count(*)::int from trainlog.workouts where id = $1', [latest])).toBe(0);

      const usage = await db.query<{ use_count: number }>('select use_count from trainlog.exercises where id = $1', [ex]);
      expect(usage.rows[0].use_count).toBe(2);
    });
  });
});
