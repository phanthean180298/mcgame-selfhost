-- Empties the players of the throwaway database and adds accounts load00001 to load05000
-- with the password loadtest. Never run this anywhere but mcgame-load-db.
truncate public.accounts cascade;
insert into public.accounts (username, password_hash, secondary_password)
select 'load' || lpad(n::text, 5, '0'), md5('loadtest'), md5('loadtest') from generate_series(1, 5000) n;
