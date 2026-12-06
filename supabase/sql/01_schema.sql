-- trainlog（筋トレの記録）v0: スキーマ・RLS・読むためのビュー・書くための関数
-- 仕様: docs/SPEC.md §2・§3・§4.2
--
-- このアプリは zanryo・shiori と同じ Supabase プロジェクトに同居する。混ざらないように：
-- - このアプリのものは、すべて2つのスキーマの中だけに作る（public には何も作らない）。
--     trainlog          … アプリから使うビュー（読む）と関数（書く）。Data API の Exposed schemas に追加する
--     trainlog_private  … テーブルと内部用の関数（Data API には公開しない）
-- - 使えるのは trainlog_private.members に登録したユーザーだけ（ログインは zanryo・shiori と共通）。
-- - zanryo・shiori のスキーマには触らない。消すときは 99_uninstall.sql（2つのスキーマを消すだけ）。
--
-- 方針
-- - テーブルはすべて user_id を持ち、RLS で本人の行だけを読める（見えないことに頼らない）。
-- - アプリからテーブルへ直接は書けない。書き込みは trainlog の関数（security definer）だけで、
--   関数の中で「登録した本人か」「自分のデータか」「値が正しいか」を確かめる。
-- - 筋トレの回は論理削除（deleted_at）。ビューは消した回を出さない。

-- 二重に実行しないための確認（実行済みなら、何も変えずにここで止まる）
do $$
begin
  if exists (select 1 from pg_namespace where nspname in ('trainlog', 'trainlog_private')) then
    raise exception '01_schema.sql はすでに実行済みです。もう一度流す必要はありません（何も変更していません）。';
  end if;
end
$$;

create schema trainlog;
create schema trainlog_private;
comment on schema trainlog is '筋トレの記録アプリ（trainlog リポジトリ）。アプリから使うビューと関数';
comment on schema trainlog_private is '筋トレの記録アプリの内部用（テーブル・内部関数。Data API に公開しない）';
revoke all on schema trainlog, trainlog_private from public;

-- ---------------------------------------------------------------------------
-- 使える人
-- ---------------------------------------------------------------------------

create table trainlog_private.members (
  user_id uuid primary key references auth.users (id) on delete cascade,
  note text,
  created_at timestamptz not null default now()
);
alter table trainlog_private.members enable row level security;
-- members にはポリシーを作らない（アプリからは見えない。確かめるのは member_uid() だけ）

-- ログイン中のユーザーが使える人なら、そのIDを返す（違えば null）。RLS の条件に使う
create or replace function trainlog_private.member_uid()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select m.user_id from trainlog_private.members m where m.user_id = auth.uid()
$$;

-- 書き込みの関数の最初に呼ぶ。使える人でなければ止める
create or replace function trainlog_private.require_member()
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := trainlog_private.member_uid();
begin
  if v_uid is null then
    raise exception 'このアプリを使える人として登録されていません。' using errcode = '42501';
  end if;
  return v_uid;
end
$$;

-- ---------------------------------------------------------------------------
-- テーブル
-- ---------------------------------------------------------------------------

-- 種目（一度登録すれば一覧から選べる。§2）
create table trainlog_private.exercises (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (length(name) between 1 and 40),
  -- 部位：chest 胸 / back 背中 / legs 脚 / shoulders 肩 / arms 腕 / abs お腹 / other その他
  body_part text not null check (body_part in ('chest', 'back', 'legs', 'shoulders', 'arms', 'abs', 'other')),
  -- 重さを上げる幅（12 回に届いたら 1 段上げる。§3.3）
  weight_step numeric not null default 2.5 check (weight_step > 0 and weight_step <= 20),
  -- 自重の種目（重さを入れない）
  is_bodyweight boolean not null default false,
  -- 使わない種目を一覧から隠す
  hidden boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index exercises_user_name on trainlog_private.exercises (user_id, name);

-- 筋トレの回（始まりと終わりの時刻だけ。終わりが空なら記録中）
create table trainlog_private.workouts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  started_at timestamptz not null,
  ended_at timestamptz,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ended_at is null or ended_at >= started_at)
);
create index workouts_user_started on trainlog_private.workouts (user_id, started_at desc) where deleted_at is null;
-- 記録中の回は1人1つまで
create unique index workouts_one_in_progress on trainlog_private.workouts (user_id)
  where ended_at is null and deleted_at is null;

-- 回の中の種目（取り組んだ順番）
create table trainlog_private.workout_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  workout_id uuid not null references trainlog_private.workouts (id) on delete cascade,
  exercise_id uuid not null references trainlog_private.exercises (id) on delete restrict,
  position int not null check (position >= 1),
  created_at timestamptz not null default now()
);
create index workout_items_workout on trainlog_private.workout_items (workout_id, position);
create index workout_items_exercise on trainlog_private.workout_items (exercise_id);

-- セット（1行が1セット。重さ × 回数。ウォームアップは記録しない。§2）
create table trainlog_private.sets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  item_id uuid not null references trainlog_private.workout_items (id) on delete cascade,
  position int not null check (position >= 1),
  -- kg。自重の種目は null
  weight numeric check (weight is null or (weight >= 0 and weight <= 1000)),
  reps int not null check (reps between 1 and 200),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index sets_item on trainlog_private.sets (item_id, position);

-- ---------------------------------------------------------------------------
-- RLS（読むのは本人の行だけ。書き込みのポリシーは作らない＝関数経由だけ）
-- ---------------------------------------------------------------------------

alter table trainlog_private.exercises enable row level security;
alter table trainlog_private.workouts enable row level security;
alter table trainlog_private.workout_items enable row level security;
alter table trainlog_private.sets enable row level security;

create policy exercises_select on trainlog_private.exercises
  for select to authenticated using (user_id = (select trainlog_private.member_uid()));
create policy workouts_select on trainlog_private.workouts
  for select to authenticated using (user_id = (select trainlog_private.member_uid()));
create policy workout_items_select on trainlog_private.workout_items
  for select to authenticated using (user_id = (select trainlog_private.member_uid()));
create policy sets_select on trainlog_private.sets
  for select to authenticated using (user_id = (select trainlog_private.member_uid()));

-- ---------------------------------------------------------------------------
-- 読むためのビュー（security_invoker：呼んだ人の権限で読む＝上の RLS が効く）
-- ---------------------------------------------------------------------------

create view trainlog.exercises with (security_invoker = true) as
  select e.id, e.name, e.body_part, e.weight_step, e.is_bodyweight, e.hidden, e.created_at,
         coalesce(u.use_count, 0)::int as use_count,
         u.last_used_at
  from trainlog_private.exercises e
  left join lateral (
    select count(*) as use_count, max(w.started_at) as last_used_at
    from trainlog_private.workout_items i
    join trainlog_private.workouts w on w.id = i.workout_id and w.deleted_at is null
    where i.exercise_id = e.id
  ) u on true;

create view trainlog.workouts with (security_invoker = true) as
  select w.id, w.started_at, w.ended_at, w.created_at, w.updated_at
  from trainlog_private.workouts w
  where w.deleted_at is null;

create view trainlog.workout_items with (security_invoker = true) as
  select i.id, i.workout_id, i.exercise_id, i.position, i.created_at
  from trainlog_private.workout_items i
  join trainlog_private.workouts w on w.id = i.workout_id and w.deleted_at is null;

create view trainlog.sets with (security_invoker = true) as
  select s.id, s.item_id, i.workout_id, i.exercise_id, s.position, s.weight, s.reps, s.created_at
  from trainlog_private.sets s
  join trainlog_private.workout_items i on i.id = s.item_id
  join trainlog_private.workouts w on w.id = i.workout_id and w.deleted_at is null;

-- ---------------------------------------------------------------------------
-- 内部の確かめ
-- ---------------------------------------------------------------------------

-- 自分の（消していない）回か。違えば止める
create or replace function trainlog_private.own_workout(p_uid uuid, p_workout_id uuid)
returns trainlog_private.workouts
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v trainlog_private.workouts;
begin
  select * into v from trainlog_private.workouts w
  where w.id = p_workout_id and w.user_id = p_uid and w.deleted_at is null;
  if not found then
    raise exception '筋トレの回が見つかりません。' using errcode = 'P0002';
  end if;
  return v;
end
$$;

-- 自分の（消していない回の）種目の並びか。違えば止める
create or replace function trainlog_private.own_item(p_uid uuid, p_item_id uuid)
returns trainlog_private.workout_items
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v trainlog_private.workout_items;
begin
  select i.* into v from trainlog_private.workout_items i
  join trainlog_private.workouts w on w.id = i.workout_id and w.deleted_at is null
  where i.id = p_item_id and i.user_id = p_uid;
  if not found then
    raise exception '種目が見つかりません。' using errcode = 'P0002';
  end if;
  return v;
end
$$;

-- 重さ・回数の値を確かめる（自重の種目は重さを入れない）
create or replace function trainlog_private.check_set_values(p_is_bodyweight boolean, p_weight numeric, p_reps int)
returns void
language plpgsql
immutable
set search_path = ''
as $$
begin
  if p_reps is null or p_reps < 1 or p_reps > 200 then
    raise exception '回数は 1〜200 で入れてください。' using errcode = '22023';
  end if;
  if p_is_bodyweight then
    if p_weight is not null then
      raise exception '自重の種目には重さを入れません。' using errcode = '22023';
    end if;
  elsif p_weight is null or p_weight < 0 or p_weight > 1000 then
    raise exception '重さは 0〜1000 kg で入れてください。' using errcode = '22023';
  end if;
end
$$;

-- ---------------------------------------------------------------------------
-- アプリから呼ぶ関数
-- ---------------------------------------------------------------------------

-- 使える人か（ログインしたあと、画面を出す前に確かめる）
create or replace function trainlog.is_member()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select trainlog_private.member_uid() is not null
$$;

-- 種目を登録する・直す（p_id が null なら新しく登録）。種目の id を返す
create or replace function trainlog.exercise_save(
  p_id uuid,
  p_name text,
  p_body_part text,
  p_weight_step numeric default 2.5,
  p_is_bodyweight boolean default false,
  p_hidden boolean default false
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := trainlog_private.require_member();
  v_name text := btrim(coalesce(p_name, ''));
  v_id uuid;
begin
  if length(v_name) < 1 or length(v_name) > 40 then
    raise exception '種目の名前は 1〜40 文字で入れてください。' using errcode = '22023';
  end if;
  if p_body_part is null or p_body_part not in ('chest', 'back', 'legs', 'shoulders', 'arms', 'abs', 'other') then
    raise exception '部位を選んでください。' using errcode = '22023';
  end if;
  if p_weight_step is null or p_weight_step <= 0 or p_weight_step > 20 then
    raise exception '上げる幅は 0〜20 kg で入れてください。' using errcode = '22023';
  end if;
  if exists (select 1 from trainlog_private.exercises e
             where e.user_id = v_uid and e.name = v_name and (p_id is null or e.id <> p_id)) then
    raise exception '同じ名前の種目がすでにあります。' using errcode = '23505';
  end if;

  if p_id is null then
    insert into trainlog_private.exercises (user_id, name, body_part, weight_step, is_bodyweight, hidden)
    values (v_uid, v_name, p_body_part, p_weight_step, coalesce(p_is_bodyweight, false), coalesce(p_hidden, false))
    returning id into v_id;
  else
    update trainlog_private.exercises e
    set name = v_name, body_part = p_body_part, weight_step = p_weight_step,
        is_bodyweight = coalesce(p_is_bodyweight, false), hidden = coalesce(p_hidden, false), updated_at = now()
    where e.id = p_id and e.user_id = v_uid
    returning e.id into v_id;
    if v_id is null then
      raise exception '種目が見つかりません。' using errcode = 'P0002';
    end if;
  end if;
  return v_id;
end
$$;

-- 筋トレを始める。すでに記録中の回があれば、その回の id を返す（二度押しでも1つだけ）
create or replace function trainlog.workout_start(p_started_at timestamptz default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := trainlog_private.require_member();
  v_at timestamptz := coalesce(p_started_at, now());
  v_id uuid;
begin
  select w.id into v_id from trainlog_private.workouts w
  where w.user_id = v_uid and w.ended_at is null and w.deleted_at is null;
  if v_id is not null then
    return v_id;
  end if;
  if v_at > now() + interval '5 minutes' then
    raise exception '未来の時刻からは始められません。' using errcode = '22023';
  end if;
  insert into trainlog_private.workouts (user_id, started_at) values (v_uid, v_at) returning id into v_id;
  return v_id;
end
$$;

-- あとから記録する（始まりと終わりを決めて、終わった回として作る）
create or replace function trainlog.workout_record_past(p_started_at timestamptz, p_ended_at timestamptz)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := trainlog_private.require_member();
  v_id uuid;
begin
  if p_started_at is null or p_ended_at is null then
    raise exception '始まりと終わりの時刻を入れてください。' using errcode = '22023';
  end if;
  if p_ended_at < p_started_at then
    raise exception '終わりは始まりより後にしてください。' using errcode = '22023';
  end if;
  if p_ended_at > now() + interval '5 minutes' then
    raise exception '未来の時刻には記録できません。' using errcode = '22023';
  end if;
  if p_ended_at - p_started_at > interval '6 hours' then
    raise exception '1回の筋トレは 6 時間までにしてください。' using errcode = '22023';
  end if;
  insert into trainlog_private.workouts (user_id, started_at, ended_at)
  values (v_uid, p_started_at, p_ended_at) returning id into v_id;
  return v_id;
end
$$;

-- 始まり・終わりの時刻を直す（終わりを null にできるのは記録中の回だけ）
create or replace function trainlog.workout_set_times(p_workout_id uuid, p_started_at timestamptz, p_ended_at timestamptz)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := trainlog_private.require_member();
  v trainlog_private.workouts := trainlog_private.own_workout(v_uid, p_workout_id);
begin
  if p_started_at is null then
    raise exception '始まりの時刻を入れてください。' using errcode = '22023';
  end if;
  if p_ended_at is null and v.ended_at is not null then
    raise exception '終わった回の終わりの時刻は消せません。' using errcode = '22023';
  end if;
  if p_ended_at is not null and p_ended_at < p_started_at then
    raise exception '終わりは始まりより後にしてください。' using errcode = '22023';
  end if;
  if greatest(p_started_at, coalesce(p_ended_at, p_started_at)) > now() + interval '5 minutes' then
    raise exception '未来の時刻にはできません。' using errcode = '22023';
  end if;
  if p_ended_at is not null and p_ended_at - p_started_at > interval '6 hours' then
    raise exception '1回の筋トレは 6 時間までにしてください。' using errcode = '22023';
  end if;
  update trainlog_private.workouts w
  set started_at = p_started_at, ended_at = p_ended_at, updated_at = now()
  where w.id = v.id;
end
$$;

-- 筋トレを終える（終わりの時刻を入れる）
create or replace function trainlog.workout_finish(p_workout_id uuid, p_ended_at timestamptz default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := trainlog_private.require_member();
  v trainlog_private.workouts := trainlog_private.own_workout(v_uid, p_workout_id);
  v_end timestamptz := coalesce(p_ended_at, now());
begin
  if v.ended_at is not null then
    return; -- すでに終わっている（二度押し）
  end if;
  if v_end < v.started_at then
    raise exception '終わりは始まりより後にしてください。' using errcode = '22023';
  end if;
  update trainlog_private.workouts w set ended_at = v_end, updated_at = now() where w.id = v.id;
end
$$;

-- 筋トレの回を消す（論理削除。中の種目・セットも見えなくなる）
create or replace function trainlog.workout_delete(p_workout_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := trainlog_private.require_member();
  v trainlog_private.workouts := trainlog_private.own_workout(v_uid, p_workout_id);
begin
  update trainlog_private.workouts w set deleted_at = now(), updated_at = now() where w.id = v.id;
end
$$;

-- 回に種目を足す（最後に並ぶ）。並びの id を返す
create or replace function trainlog.item_add(p_workout_id uuid, p_exercise_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := trainlog_private.require_member();
  v trainlog_private.workouts := trainlog_private.own_workout(v_uid, p_workout_id);
  v_pos int;
  v_id uuid;
begin
  if not exists (select 1 from trainlog_private.exercises e where e.id = p_exercise_id and e.user_id = v_uid) then
    raise exception '種目が見つかりません。' using errcode = 'P0002';
  end if;
  select coalesce(max(i.position), 0) + 1 into v_pos
  from trainlog_private.workout_items i where i.workout_id = v.id;
  insert into trainlog_private.workout_items (user_id, workout_id, exercise_id, position)
  values (v_uid, v.id, p_exercise_id, v_pos) returning id into v_id;
  update trainlog_private.workouts w set updated_at = now() where w.id = v.id;
  return v_id;
end
$$;

-- 回から種目を外す（その種目のセットも消える。あとの種目の順番を詰める）
create or replace function trainlog.item_delete(p_item_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := trainlog_private.require_member();
  v trainlog_private.workout_items := trainlog_private.own_item(v_uid, p_item_id);
begin
  delete from trainlog_private.workout_items i where i.id = v.id;
  update trainlog_private.workout_items i set position = i.position - 1
  where i.workout_id = v.workout_id and i.position > v.position;
  update trainlog_private.workouts w set updated_at = now() where w.id = v.workout_id;
end
$$;

-- セットを記録する（その種目の最後に並ぶ）。セットの id を返す
create or replace function trainlog.set_add(p_item_id uuid, p_weight numeric, p_reps int)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := trainlog_private.require_member();
  v trainlog_private.workout_items := trainlog_private.own_item(v_uid, p_item_id);
  v_bw boolean;
  v_pos int;
  v_id uuid;
begin
  select e.is_bodyweight into v_bw from trainlog_private.exercises e where e.id = v.exercise_id;
  perform trainlog_private.check_set_values(v_bw, p_weight, p_reps);
  select coalesce(max(s.position), 0) + 1 into v_pos from trainlog_private.sets s where s.item_id = v.id;
  insert into trainlog_private.sets (user_id, item_id, position, weight, reps)
  values (v_uid, v.id, v_pos, p_weight, p_reps) returning id into v_id;
  update trainlog_private.workouts w set updated_at = now() where w.id = v.workout_id;
  return v_id;
end
$$;

-- セットの重さ・回数を直す
create or replace function trainlog.set_update(p_set_id uuid, p_weight numeric, p_reps int)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := trainlog_private.require_member();
  v_item uuid;
  v trainlog_private.workout_items;
  v_bw boolean;
begin
  select s.item_id into v_item from trainlog_private.sets s where s.id = p_set_id and s.user_id = v_uid;
  if v_item is null then
    raise exception 'セットが見つかりません。' using errcode = 'P0002';
  end if;
  v := trainlog_private.own_item(v_uid, v_item);
  select e.is_bodyweight into v_bw from trainlog_private.exercises e where e.id = v.exercise_id;
  perform trainlog_private.check_set_values(v_bw, p_weight, p_reps);
  update trainlog_private.sets s set weight = p_weight, reps = p_reps, updated_at = now() where s.id = p_set_id;
  update trainlog_private.workouts w set updated_at = now() where w.id = v.workout_id;
end
$$;

-- セットを消す（あとのセットの順番を詰める）
create or replace function trainlog.set_delete(p_set_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := trainlog_private.require_member();
  v_set trainlog_private.sets;
  v trainlog_private.workout_items;
begin
  select * into v_set from trainlog_private.sets s where s.id = p_set_id and s.user_id = v_uid;
  if not found then
    raise exception 'セットが見つかりません。' using errcode = 'P0002';
  end if;
  v := trainlog_private.own_item(v_uid, v_set.item_id);
  delete from trainlog_private.sets s where s.id = v_set.id;
  update trainlog_private.sets s set position = s.position - 1
  where s.item_id = v_set.item_id and s.position > v_set.position;
  update trainlog_private.workouts w set updated_at = now() where w.id = v.workout_id;
end
$$;

-- 前回の同じ種目のセット（記録の画面に出す・欄の最初の値にする。§3.3）
-- p_before_workout を渡すと、その回より前に始めた回だけから探す（今の回は含めない）
create or replace function trainlog.previous_sets(p_exercise_id uuid, p_before_workout uuid default null)
returns table (workout_id uuid, started_at timestamptz, set_position int, weight numeric, reps int)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := trainlog_private.require_member();
  v_before timestamptz;
  v_item uuid;
begin
  if p_before_workout is not null then
    v_before := (trainlog_private.own_workout(v_uid, p_before_workout)).started_at;
  end if;
  -- いちばん新しい回の、その種目の最初の並び
  select i.id into v_item
  from trainlog_private.workout_items i
  join trainlog_private.workouts w on w.id = i.workout_id and w.deleted_at is null
  where i.user_id = v_uid and i.exercise_id = p_exercise_id
    and (p_before_workout is null or (w.id <> p_before_workout and w.started_at < v_before))
    and exists (select 1 from trainlog_private.sets s where s.item_id = i.id)
  order by w.started_at desc, i.position
  limit 1;
  if v_item is null then
    return;
  end if;
  return query
  select i.workout_id, w.started_at, s.position, s.weight, s.reps
  from trainlog_private.sets s
  join trainlog_private.workout_items i on i.id = s.item_id
  join trainlog_private.workouts w on w.id = i.workout_id
  where s.item_id = v_item
  order by s.position;
end
$$;

-- ---------------------------------------------------------------------------
-- 権限（作った関数は、そのままだと誰でも実行できるので、ここで絞る）
-- ---------------------------------------------------------------------------

grant usage on schema trainlog to authenticated;
-- ビュー（security_invoker）と RLS の条件が private のテーブル・関数を使うため
grant usage on schema trainlog_private to authenticated;

grant select on trainlog_private.exercises, trainlog_private.workouts,
  trainlog_private.workout_items, trainlog_private.sets to authenticated;
grant select on trainlog.exercises, trainlog.workouts, trainlog.workout_items, trainlog.sets to authenticated;

revoke all on all functions in schema trainlog from public, anon, authenticated;
revoke all on all functions in schema trainlog_private from public, anon, authenticated;

-- RLS の条件で使う（中身は「自分が登録されているか」だけ）
grant execute on function trainlog_private.member_uid() to authenticated;

grant execute on function
  trainlog.is_member(),
  trainlog.exercise_save(uuid, text, text, numeric, boolean, boolean),
  trainlog.workout_start(timestamptz),
  trainlog.workout_record_past(timestamptz, timestamptz),
  trainlog.workout_set_times(uuid, timestamptz, timestamptz),
  trainlog.workout_finish(uuid, timestamptz),
  trainlog.workout_delete(uuid),
  trainlog.item_add(uuid, uuid),
  trainlog.item_delete(uuid),
  trainlog.set_add(uuid, numeric, int),
  trainlog.set_update(uuid, numeric, int),
  trainlog.set_delete(uuid),
  trainlog.previous_sets(uuid, uuid)
to authenticated;
