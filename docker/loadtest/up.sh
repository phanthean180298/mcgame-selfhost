#!/bin/sh
# Starts the throwaway stack and copies tables and game data into it. The players stay behind:
# only the schema and the data of the "data" and "shop" schemas and the server settings are copied.
set -eu
cd "$(dirname "$0")/../.."
compose() { docker compose -f docker/loadtest/docker-compose.yml "$@"; }
sql() { docker exec -i mcgame-load-db psql -q -U supabase_admin -d postgres "$@"; }
compose up -d db redis
tries=0
until docker exec mcgame-load-db pg_isready -q -h 127.0.0.1 -U postgres; do
  tries=$((tries + 1)); [ "$tries" -lt 60 ] || { echo "database did not start" >&2; exit 1; }
  sleep 2
done
sql -c "create role game_server login bypassrls password 'loadtest'" 2>/dev/null || true
docker exec supabase-db pg_dump -U postgres -d postgres -n public -n player -n data -n shop \
  --exclude-table-data='player.*' --exclude-table-data='public.*' | sql >bin/loadtest-restore.log 2>&1 || true
sql <supabase/seeds/runtime_config.sql >>bin/loadtest-restore.log 2>&1
sql -v ON_ERROR_STOP=1 < docker/loadtest/prepare.sql
compose up -d server
