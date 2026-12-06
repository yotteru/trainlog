-- trainlog（筋トレの記録）: 使える人を登録する
-- このアプリを使えるのは、ここに登録したユーザーだけ（ログインは zanryo・shiori と共通）。
--
-- <USER_ID> を、Authentication → Users に出ている自分の UID に置き換えて実行する。
-- zanryo と同じメールアドレスでログインするなら、zanryo で使っているユーザーと同じ UID になる。

insert into trainlog_private.members (user_id, note)
values ('<USER_ID>', '自分')
on conflict (user_id) do nothing;

-- 確認（登録した UID と作った日時だけを出す。メールアドレスは出さない）
select m.user_id, m.note, m.created_at
from trainlog_private.members m;
