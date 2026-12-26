#!/bin/sh
# make game <setup|up|db|down|reset|owner|backup|verify|restore|pitr-verify|pitr-restore>: the one compose stack (docker/docker-compose.yml) for dev and
# prod. setup writes docker/.env with fresh secrets, up starts the database, applies migrations
# (and the seeds on a fresh database) and starts every service, down stops them, reset wipes the
# database and storage back to migrations plus seeds. db only starts the database and migrates it. CONFIRM=1 answers the questions.
# owner EMAIL=<address> creates the first dashboard owner with a random password, shown once.
# The game server connects as the game_server role; up creates its password in docker/.env.
# Test accounts (supabase/seeds/dev) are loaded only when GAME_SERVER_ENVIRONMENT is not production.

set -e

repo_root=$(CDPATH= cd -- "$(dirname "$0")/../.." && pwd)
dir="$repo_root/docker"
env_file="$dir/.env"
compose_file="$dir/docker-compose.yml"

compose() {
	env="$env_file"
	[ -f "$env" ] || env="$dir/.env.example"
	docker compose --env-file "$env" -f "$compose_file" "$@"
}

read_env() {
	value=$(grep -E "^$1=" "$env_file" | head -n 1 | cut -d '=' -f 2-)
	if [ -z "$value" ]; then
		echo "Missing $1 in $env_file"
		exit 1
	fi
	printf '%s' "$value"
}

confirm() {
	[ "${CONFIRM:-}" = "1" ] && return 0
	if [ -t 0 ]; then
		printf '%s (y/N) ' "$1"
		read -r reply
		case "$reply" in
			[Yy]*) return 0 ;;
		esac
	fi
	echo "Aborted. Run again with CONFIRM=1 to skip the question."
	exit 1
}

ensure_secret() {
	grep -qE "^$1=.+" "$env_file" && return 0
	sed -i.old -e "/^$1=/d" "$env_file"
	printf '\n%s=%s\n' "$1" "$(openssl rand -hex 32)" >> "$env_file"
	rm -f "$env_file.old"
}

# Losing GAME_IDENTITY_KEY makes every stored name, birth date and phone unreadable for good.
ensure_game_secrets() {
	ensure_secret GAME_DB_PASSWORD
	ensure_secret GAME_IDENTITY_KEY
}

# The private key can read every backup. It is made once and never replaced here, because the older
# backups need it.
ensure_backup_key() {
	grep -qE '^BACKUP_PUBLIC_KEY=.+' "$env_file" && return 0
	key_file="$dir/backup-private.key"
	if [ -e "$key_file" ]; then
		echo "docker/backup-private.key exists but BACKUP_PUBLIC_KEY in docker/.env is empty; put the old value back."
		exit 1
	fi
	compose build -q db-backup
	key_pair=$(docker run --rm --network none --entrypoint sh mcgame-db-backup -c 'dbbackup keygen /tmp/key && cat /tmp/key')
	(umask 077 && printf '%s\n' "$key_pair" | sed -n 2p > "$key_file")
	sed -i.old -e '/^BACKUP_PUBLIC_KEY=/d' "$env_file"
	printf '\nBACKUP_PUBLIC_KEY=%s\n' "$(printf '%s\n' "$key_pair" | sed -n 1p)" >> "$env_file"
	rm -f "$env_file.old"
	echo "===> New backup key: copy docker/backup-private.key to a safe place off this machine."
}

set_game_db_password() {
	printf "alter role game_server login password '%s';\n" "$(read_env GAME_DB_PASSWORD)" |
		compose exec -T db psql -U postgres -d "$db_name" -v ON_ERROR_STOP=1 -q
}

# The backup container closes the current change file every minute; only a superuser may allow that.
allow_backup() {
	compose exec -T db psql -U supabase_admin -d "$db_name" -v ON_ERROR_STOP=1 -q -c \
		"grant execute on function pg_catalog.pg_switch_wal() to postgres"
}

seed_test_accounts() {
	[ "$(read_env GAME_SERVER_ENVIRONMENT)" = "production" ] && return 0
	echo "===> Loading the test accounts..."
	for seed in "$repo_root"/supabase/seeds/dev/*.sql; do
		[ -e "$seed" ] || continue
		compose exec -T db psql -U postgres -d "$db_name" -v ON_ERROR_STOP=1 -q -o /dev/null < "$seed"
	done
}

has_database() {
	[ -d "$dir/volumes/db/data" ] && [ -n "$(ls -A "$dir/volumes/db/data" 2>/dev/null)" ]
}

wipe() {
	echo "===> Removing the containers, their volumes, the database and storage..."
	compose --profile "*" down -v --remove-orphans
	rm -rf "$dir/volumes/db/data" "$dir/volumes/storage"
}

# setup starts docker/.env over from .env.example, keeps the Google sign-in values the old file
# had, and generates every secret with Supabase's own scripts.
setup() {
	if has_database; then
		confirm "A database made with the current secrets exists; new secrets need a new database. Wipe it?"
		wipe
	fi
	carried=""
	if [ -f "$env_file" ]; then
		carried=$(grep -E '^(GOOGLE_ENABLED|GOOGLE_CLIENT_ID|GOOGLE_SECRET)=' "$env_file" || true)
	fi
	cp "$dir/.env.example" "$env_file"
	chmod 600 "$env_file"
	echo "$carried" | while IFS= read -r line; do
		[ -n "$line" ] || continue
		key=${line%%=*}
		value=${line#*=}
		sed -i.old -e "s|^$key=.*$|$key=$value|" "$env_file"
	done
	(cd "$dir" && sh utils/generate-keys.sh --update-env && sh utils/add-new-auth-keys.sh --update-env)
	sed -i.old -e "s|^ADMIN_DASHBOARD_SECRET=.*$|ADMIN_DASHBOARD_SECRET=$(openssl rand -hex 32)|" "$env_file"
	sed -i.old -e "s|^REDIS_PASSWORD=.*$|REDIS_PASSWORD=$(openssl rand -hex 32)|" "$env_file"
	rm -f "$dir/.env.old" "$dir/docker-compose.yml.old"
	echo "===> docker/.env is ready; start the stack with: make game up"
}

# ask_db prints one value and fails when the database gives no answer, so an unanswered question is
# never taken for an empty database.
ask_db() {
	tries=0
	until answer=$(compose exec -T db psql -U postgres -d "$db_name" -v ON_ERROR_STOP=1 -tAc "$1"); do
		tries=$((tries + 1))
		if [ "$tries" -ge 15 ]; then
			echo "The database does not answer; nothing was changed." >&2
			return 1
		fi
		sleep 2
	done
	printf '%s' "$answer" | tr -d '[:space:]'
}

migrate() {
	ensure_game_secrets
	direct_port=$(read_env POSTGRES_DIRECT_PORT)
	db_name=$(read_env POSTGRES_DB)
	password=$(read_env POSTGRES_PASSWORD)
	export PGSSLMODE=disable
	db_url="postgresql://postgres:${password}@127.0.0.1:${direct_port}/${db_name}?sslmode=disable"

	echo "===> Starting the database..."
	compose up -d db
	until compose exec -T db pg_isready -U postgres -h localhost >/dev/null 2>&1; do
		sleep 1
	done

	history=$(ask_db "select to_regclass('supabase_migrations.schema_migrations') is not null")
	applied=0
	case "$history" in t | true | f | false) ;; *) echo "Unexpected answer from the database: $history"; exit 1 ;; esac
	if [ "$history" = "t" ] || [ "$history" = "true" ]; then
		history=true
		applied=$(ask_db "select count(*) from supabase_migrations.schema_migrations")
		if [ "$applied" = "0" ]; then
			tables=$(ask_db "select to_regclass('data.data_tbl_achievement') is not null")
			if [ "$tables" = "t" ] || [ "$tables" = "true" ]; then
				echo "The migration history is empty but the game tables exist: a half-applied database."
				echo "Run 'make game reset'."
				exit 1
			fi
		fi
	fi

	echo "===> Applying migrations..."
	if [ "$history" = "true" ] && [ "$applied" != "0" ]; then
		supabase db push --workdir "$repo_root" --db-url "$db_url" --yes
	else
		supabase db push --workdir "$repo_root" --db-url "$db_url" --include-seed --yes
		seed_test_accounts
	fi
	set_game_db_password
	allow_backup
}

# owner makes a Supabase Auth user and gives it the owner role, only while no owner exists.
owner() {
	case "${EMAIL:-}" in
		*[!A-Za-z0-9@._+-]* | "") echo "usage: make game owner EMAIL=<address>"; exit 2 ;;
		*?@?*.?*) ;;
		*) echo "usage: make game owner EMAIL=<address>"; exit 2 ;;
	esac
	db_name=$(read_env POSTGRES_DB)
	existing=$(ask_db "select count(*) from public.admin_users where role = 'owner'")
	if [ "$existing" != "0" ]; then
		echo "An owner already exists; add other admins from that account."
		exit 1
	fi
	key=$(read_env SERVICE_ROLE_KEY)
	owner_password=$(openssl rand -hex 16)
	reply=$(printf 'header = "apikey: %s"\nheader = "Authorization: Bearer %s"\nheader = "Content-Type: application/json"\ndata = "{\\"email\\":\\"%s\\",\\"password\\":\\"%s\\",\\"email_confirm\\":true}"\n' "$key" "$key" "$EMAIL" "$owner_password" |
		curl -sS -K - "http://127.0.0.1:$(read_env API_GW_HTTP_PORT)/auth/v1/admin/users")
	user_id=$(printf '%s' "$reply" | sed -nE 's/^\{"id":"([0-9a-f-]{36})".*/\1/p')
	if [ -z "$user_id" ]; then
		echo "Supabase Auth refused to create the user: $(printf '%s' "$reply" | cut -c1-200)"
		exit 1
	fi
	compose exec -T db psql -U postgres -d "$db_name" -v ON_ERROR_STOP=1 -qc "insert into public.admin_users (user_id, role) values ('$user_id', 'owner')"
	echo "===> Owner $EMAIL created. Password, shown only once: $owner_password"
}

up() {
	if [ ! -f "$env_file" ]; then
		echo "Missing docker/.env; run: make game setup"
		exit 1
	fi
	ensure_backup_key
	migrate
	echo "===> Starting every service..."
	compose up -d --build --remove-orphans
	compose exec -T rtmp-edge nginx -s reload
	docker image prune -f --filter label=com.docker.compose.project=mcgame
	docker builder prune -f >/dev/null
}

down() {
	compose --profile "*" down --remove-orphans
}

reset() {
	confirm "Wipe the database and storage back to the migrations and seeds?"
	wipe
	up
}

case "$1" in
	setup) setup ;;
	up) up ;;
	db) migrate ;;
	down) down ;;
	reset) reset ;;
	owner) owner ;;
	backup | verify | restore) sh "$dir/utils/backup.sh" "$1" ;;
	pitr-verify | pitr-restore) sh "$dir/utils/pitr.sh" "$1" ;;
	*)
		echo "usage: make game <setup|up|db|down|reset|owner|backup|verify|restore|pitr-verify|pitr-restore>"
		exit 2
		;;
esac
