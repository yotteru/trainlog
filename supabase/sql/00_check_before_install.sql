-- trainlog（筋トレの記録）: 入れる前の確認（読むだけ。何も変更しない）
-- zanryo・shiori と同じ Supabase プロジェクトの SQL Editor で実行する。
-- SQL Editor は最後のクエリの結果しか表示しないので、確認をすべて1つの表にまとめている。
-- 1 と 2 の result が OK なら、01_schema.sql に進んでよい。

select '1. trainlog という名前のスキーマがまだ無い' as check_item,
       case when exists (select 1 from pg_namespace where nspname in ('trainlog', 'trainlog_private'))
            then 'NG：すでにある（入れずに相談する）' else 'OK' end as result
union all
select '2. 同じプロジェクトに zanryo がある（同じログインを使うため）',
       case when exists (select 1 from pg_namespace where nspname = 'zanryo')
            then 'OK' else '注意：zanryo が見つからない（開いているプロジェクトが違うかもしれない）' end
union all
select '3. 参考：このプロジェクトにある独自スキーマ',
       coalesce(string_agg(nspname, ', ' order by nspname), '(なし)')
from pg_namespace
where nspname not like 'pg\_%'
  and nspname not in ('information_schema', 'auth', 'storage', 'realtime', 'extensions',
                      'graphql', 'graphql_public', 'vault', 'pgsodium', 'pgsodium_masks',
                      'supabase_functions', 'supabase_migrations', 'net', 'cron', 'pgbouncer');
