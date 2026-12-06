-- trainlog（筋トレの記録）: すべて削除する
-- このアプリのデータと関数を消す。zanryo・shiori のテーブル・ユーザー（auth.users）には影響しない。
-- ※ 元に戻せない。記録もすべて消える。
--
-- Edge Function（trainlog- で始まるもの）とシークレット（TRAINLOG_ で始まるもの）は、ダッシュボードから別に消す。
-- Data API の Exposed schemas から trainlog を外すのも忘れずに。

drop schema if exists trainlog cascade;
drop schema if exists trainlog_private cascade;
