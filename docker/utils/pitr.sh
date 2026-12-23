#!/bin/sh
# make game <pitr-verify|pitr-restore>: the database as it was at any minute the continuous backup
# covers. AT="2026-12-23 10:00:00+07" picks the moment, without it the newest change is used.
# verify rebuilds it in a throwaway volume, never touches the live one,
# and writes a fingerprint per table. restore builds the new database first, then stops the game,
# keeps the old data in docker/volumes/db/data.before-<time> and swaps them.
# KEY=<path> is the private key (docker/backup-private.key), CLUSTER=<id> picks a cluster when the
# archive holds several.

set -e
dir=$(CDPATH= cd -- "$(dirname "$0")/.." && pwd)
image=mcgame-db-backup
worker=mcgame-pitr
key="${KEY:-$dir/backup-private.key}"

archive=$(grep -E '^BACKUP_DIR=' "$dir/.env" | head -n 1 | cut -d '=' -f 2-)
archive="${archive:-./backups/continuous}"
case "$archive" in /*) ;; *) archive="$dir/${archive#./}" ;; esac

[ -f "$key" ] || { echo "Missing the private key: $key (or pass KEY=<path>)"; exit 1; }
if [ -z "${CLUSTER:-}" ]; then
	count=$(find "$archive" -mindepth 1 -maxdepth 1 -type d | wc -l | tr -d ' ')
	if [ "$count" != "1" ]; then
		echo "The archive holds $count databases; pass CLUSTER=<id>:"
		ls -t "$archive"
		exit 1
	fi
	CLUSTER=$(basename "$(find "$archive" -mindepth 1 -maxdepth 1 -type d)")
fi

recover_into() {
	docker rm -f "$worker" >/dev/null 2>&1 || true
	docker run --rm --name "$worker" --network none -e TARGET_TIME="${AT:-}" -e KEEP_FINGERPRINT=1 \
		-v "$archive/$CLUSTER:/archive:ro" -v "$key:/key:ro" -v "$out:/out" -v "$1:/restore" \
		--entrypoint recover.sh "$image"
}

started=$(date +%s)
out="$dir/backups/pitr"
mkdir -p "$out"
case "$1" in
	pitr-verify)
		volume=mcgame-pitr-verify
		docker volume rm "$volume" >/dev/null 2>&1 || true
		trap 'docker volume rm "$volume" >/dev/null 2>&1 || true' EXIT
		docker volume create "$volume" >/dev/null
		recover_into "$volume"
		;;
	pitr-restore)
		if [ "${CONFIRM:-}" != "1" ]; then
			[ -t 0 ] || { echo "Run again with CONFIRM=1 to replace the live database."; exit 1; }
			printf 'Replace the live database with its state at %s? (y/N) ' "${AT:-the newest change}"
			read -r reply
			case "$reply" in [Yy]*) ;; *) echo "Aborted."; exit 1 ;; esac
		fi
		data="$dir/volumes/db/data"
		stamp=$(date +%Y%m%d_%H%M%S)
		mkdir "$data.new-$stamp"
		recover_into "$data.new-$stamp"
		docker compose --env-file "$dir/.env" -f "$dir/docker-compose.yml" down
		if [ -d "$data" ]; then mv "$data" "$data.before-$stamp"; fi
		mv "$data.new-$stamp" "$data"
		docker compose --env-file "$dir/.env" -f "$dir/docker-compose.yml" up -d redis
		docker exec mcgame-redis sh -c 'until redis-cli ping >/dev/null 2>&1; do sleep 1; done; redis-cli FLUSHALL' >/dev/null
		docker compose --env-file "$dir/.env" -f "$dir/docker-compose.yml" up -d
		echo "===> The previous data is in $data.before-$stamp; delete it when the game is checked."
		;;
	*) echo "usage: make game <pitr-verify|pitr-restore>"; exit 2 ;;
esac
echo "===> Took $(($(date +%s) - started)) seconds; one line per table in $out/fingerprint.txt"
