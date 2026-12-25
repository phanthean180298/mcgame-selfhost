# Database

One Postgres 17 in `docker/docker-compose.yml` (container `supabase-db`, host port 54322 on 127.0.0.1 only).

## Who connects as what

- `postgres`: migrations and tools only.
- `game_server`: the game server (`GAME_DB_PASSWORD` in `docker/.env`, set on the role by `make game up`). It has BYPASSRLS because many `player` tables have RLS on with no policy. It reads and writes `player`, `shop` and `public`, only reads `data`, and cannot see `public.admin_users` or `auth`, or change the schema.
- **A new table in `player` or `public` needs its own grant to `game_server` in the same migration.** There is no automatic grant there, so ledger partitions stay read-only. New functions in the four schemas, and tables in `shop` and `data`, are granted automatically.
- `game_tuning`, `gateway_config`, `gm_settings` and `server_settings` are closed to `anon` and `authenticated`. The dashboard uses `service_role`.

## Seeds

`supabase/seeds/*.sql` loads on every fresh database. `supabase/seeds/dev/` holds test accounts and is skipped when `GAME_SERVER_ENVIRONMENT=production`.

## Backup and restore

- `make game backup` writes `docker/backups/mcgame_<time>.dump` (game schemas, dashboard users, migration history).
- `make game verify FILE=<path>` restores it into a throwaway container and writes row counts next to it.
- `make game restore FILE=<path>` asks first, saves the current state, stops the game server, replaces the data in one transaction, then clears Redis.
- The Windows tool `cmd/game` has no backup, verify, restore or owner command.

## Continuous backup

- The `mcgame-db-backup` container (`cmd/dbbackup`, `docker/backup/`) streams every change through the replication slot `mcgame_backup`, closes a change file each minute and takes a full copy each day. A change is in the archive within about two minutes.
- Kept for 14 days and at least two full copies, in `BACKUP_DIR` (default `docker/backups/continuous`, one directory per database cluster). **The default is on this machine; point it at another disk or a synced folder before launch.**
- Files are encrypted for `BACKUP_PUBLIC_KEY`. Only `docker/backup-private.key` opens them. `make game up` makes the pair once. Lose that file and the archive is useless, so keep a copy off this machine together with `docker/.env`.
- `make game pitr-verify AT="2026-12-23 10:00:00+07"` rebuilds that moment in a throwaway volume and writes row counts and a hash per table to `docker/backups/pitr/fingerprint.txt`. Without `AT` it uses the newest change.
- `make game pitr-restore AT=...` builds the new database first, then swaps it in and clears Redis. The old data stays in `docker/volumes/db/data.before-<time>`.
- After a restore, or when the slot is lost (stopped so long that 512 MB of changes piled up), the archiver starts over with a new full copy by itself.
- `docker/volumes/db/pg_hba.conf` is the image's file plus replication for `postgres` from private networks. Compare it when the database image is updated.
- Rehearsed on 2026-12-23: a deleted account came back, all 221 tables matched, live restore 15 s for a 45 MB database. Not rehearsed: another empty machine.

## Capturing migrations

`supabase db diff` against the compose database adds a false `CREATE EXTENSION "pg_net"` and its comment, because `docker/volumes/db/webhooks.sql` creates it. Delete those lines, then run `supabase migration repair --status applied <version>`.

Honor is a wallet column that `player.update_character_full` does not write: `CharacterRepository.Update` saves it with `player.save_character_honor` (migration `20261225030833`). Before that every change to honor was lost at the next login.
