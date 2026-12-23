-- One line per game table: name, row count and a hash of every row, independent of row order.
-- Times are read in UTC, so two databases with other time zones still agree.
set timezone to 'UTC';
select format('select %L, count(*), coalesce(sum(hashtextextended(t::text, 0)), 0) from %I.%I as t;',
  schemaname || '.' || tablename, schemaname, tablename)
from pg_tables
where schemaname in ('public', 'player', 'data', 'shop', 'auth', 'supabase_migrations')
order by schemaname, tablename
\gexec
