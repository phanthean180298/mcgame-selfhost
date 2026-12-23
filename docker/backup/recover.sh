#!/bin/sh
# Rebuilds the database from the encrypted archive into /restore (an empty directory), up to
# TARGET_TIME or the newest change, then stops it cleanly. Runs in the backup image, without a
# network. /archive is one cluster's directory of the archive, /key the private key.

set -e
export BACKUP_PRIVATE_KEY_FILE=/key
data=/restore
[ -z "$(ls -A "$data")" ] || { echo "The target directory is not empty."; exit 1; }

copy=$(dbbackup pick /archive "${TARGET_TIME:-}")
echo "===> Unpacking $(basename "$copy")"
dbbackup open "$copy" > /tmp/copy.tar
tar -xf /tmp/copy.tar -C "$data"
rm -f /tmp/copy.tar
if [ -f /archive/pgsodium_root.key.gz.enc ]; then
	dbbackup open /archive/pgsodium_root.key.gz.enc > /etc/postgresql-custom/pgsodium_root.key
	chown postgres:postgres /etc/postgresql-custom/pgsodium_root.key
	chmod 600 /etc/postgresql-custom/pgsodium_root.key
fi
cp /key /run/backup.key
chown postgres:postgres /run/backup.key
chmod 400 /run/backup.key
chown -R postgres:postgres "$data"
chmod 700 "$data"
touch "$data/recovery.signal"
chown postgres:postgres "$data/recovery.signal"

set -- -c "restore_command=BACKUP_PRIVATE_KEY_FILE=/run/backup.key dbbackup fetch /archive/wal %f > \"%p\"" \
	-c recovery_target_action=promote -c recovery_target_timeline=latest
if [ -n "${TARGET_TIME:-}" ]; then set -- "$@" -c "recovery_target_time=$TARGET_TIME"; fi

echo "===> Replaying changes"
gosu postgres postgres -D "$data" -c config_file=/etc/postgresql/postgresql.conf -c "data_directory=$data" \
	-c cron.launch_active_jobs=off -c listen_addresses=localhost "$@" > /tmp/postgres.log 2>&1 &
server=$!
until [ "$(psql -U supabase_admin -h localhost -d postgres -tAc 'select pg_is_in_recovery()' 2>/dev/null)" = "f" ]; do
	kill -0 "$server" 2>/dev/null || { tail -n 20 /tmp/postgres.log; echo "The restore failed."; exit 1; }
	sleep 1
done
grep -E "recovery stopping|last completed transaction|consistent recovery" /tmp/postgres.log || true
psql -U supabase_admin -h localhost -d postgres -qtA -v ON_ERROR_STOP=1 -f /usr/local/share/fingerprint.sql > /tmp/fingerprint.txt
echo "===> Restored, $(wc -l < /tmp/fingerprint.txt | tr -d ' ') tables"
kill -INT "$server"
wait "$server" || true
[ -z "${KEEP_FINGERPRINT:-}" ] || cp /tmp/fingerprint.txt /out/fingerprint.txt
