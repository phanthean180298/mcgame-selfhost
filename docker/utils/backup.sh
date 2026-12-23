#!/bin/sh
# make game <backup|verify|restore>: copies of the game database (accounts, players, game data,
# dashboard users, migration history) in docker/backups. verify restores a copy into a throwaway
# container and never touches the live database. restore saves the current state first, stops the
# game server, replaces the database in one transaction and clears Redis. FILE=<path> picks a copy
# for verify and restore. The copies hold password hashes and are not encrypted.

set -e
umask 077

dir=$(CDPATH= cd -- "$(dirname "$0")/.." && pwd)
backup_dir="$dir/backups"
live="${MCGAME_DB_CONTAINER:-supabase-db}"
scratch="mcgame-db-verify"
schemas="public player data shop auth supabase_migrations"

count_rows() {
	docker exec -i "$1" psql -U supabase_admin -d postgres -v ON_ERROR_STOP=1 -qtA <<'SQL'
select format('select %L, count(*) from %I.%I;', schemaname || '.' || tablename, schemaname, tablename)
from pg_tables
where schemaname in ('public', 'player', 'data', 'shop', 'auth', 'supabase_migrations')
order by schemaname, tablename
\gexec
SQL
}

backup() {
	mkdir -p "$backup_dir"
	file="$backup_dir/mcgame_$(date +%Y%m%d_%H%M%S).dump"
	set --
	for schema in $schemas; do set -- "$@" -n "$schema"; done
	if ! docker exec "$live" pg_dump -U supabase_admin -d postgres -Fc "$@" > "$file.part"; then
		rm -f "$file.part"
		echo "Backup failed."
		exit 1
	fi
	mv "$file.part" "$file"
	echo "===> Saved $file"
}

need_file() {
	if [ -z "${FILE:-}" ] || [ ! -f "$FILE" ]; then
		echo "Pass the copy to use: FILE=docker/backups/<name>.dump"
		exit 2
	fi
}

load_into() {
	docker exec -i "$1" sh -c 'umask 077; cat > /tmp/restore.dump' < "$FILE"
	docker exec -i "$1" sh -s <<'SH'
set -e
umask 077
trap 'rm -f /tmp/restore.dump /tmp/restore.sql /tmp/restore.log' EXIT
{
	echo "do \$\$ begin if not exists (select 1 from pg_roles where rolname = 'game_server') then create role game_server nologin bypassrls; end if; end \$\$;"
	echo "drop schema if exists supabase_migrations, shop, player, data, public, auth cascade;"
} > /tmp/restore.sql
pg_restore -f - /tmp/restore.dump >> /tmp/restore.sql
echo "grant usage on schema public to public;" >> /tmp/restore.sql
if ! psql -U supabase_admin -d postgres -v ON_ERROR_STOP=1 -1 -q -o /dev/null -f /tmp/restore.sql 2>/tmp/restore.log; then
	grep -E 'ERROR|FATAL' /tmp/restore.log >&2
	echo "Restore failed; the database was left as it was." >&2
	exit 1
fi
SH
}

verify() {
	need_file
	image=$(docker inspect -f '{{.Config.Image}}' "$live")
	docker rm -f "$scratch" >/dev/null 2>&1 || true
	trap 'docker rm -f "$scratch" >/dev/null 2>&1 || true' EXIT
	docker run -d --name "$scratch" --network none -e POSTGRES_PASSWORD="$(openssl rand -hex 16)" "$image" >/dev/null
	tries=0
	until docker exec "$scratch" psql -U supabase_admin -h localhost -d postgres -tAc "select 1" >/dev/null 2>&1; do
		tries=$((tries + 1))
		[ "$tries" -lt 60 ] || { echo "The throwaway database did not start."; exit 1; }
		sleep 2
	done
	load_into "$scratch"
	count_rows "$scratch" > "$FILE.rows"
	echo "===> Restored into a throwaway database: $(wc -l < "$FILE.rows" | tr -d ' ') tables, row counts in $FILE.rows"
}

restore() {
	need_file
	if [ "${CONFIRM:-}" != "1" ]; then
		[ -t 0 ] || { echo "Run again with CONFIRM=1 to replace the live database."; exit 1; }
		printf 'Replace the live database with %s? (y/N) ' "$FILE"
		read -r reply
		case "$reply" in [Yy]*) ;; *) echo "Aborted."; exit 1 ;; esac
	fi
	docker stop -t 60 mcgame-server >/dev/null
	trap 'docker start mcgame-server >/dev/null' EXIT
	backup
	load_into "$live"
	docker exec mcgame-redis redis-cli FLUSHALL >/dev/null
	docker restart supabase-rest supabase-auth >/dev/null
	echo "===> Restored. Run make game up if the copy is older than the latest migration."
}

case "$1" in
	backup) backup ;;
	verify) verify ;;
	restore) restore ;;
	*) echo "usage: make game <backup|verify|restore>"; exit 2 ;;
esac
