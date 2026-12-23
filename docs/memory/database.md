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
- Not covered yet: a schedule, encryption, and a copy off this machine (prompt 15). The Windows tool `cmd/game` has no backup, verify, restore or owner command.

## Capturing migrations

`supabase db diff` against the compose database adds a false `CREATE EXTENSION "pg_net"` and its comment, because `docker/volumes/db/webhooks.sql` creates it. Delete those lines, then run `supabase migration repair --status applied <version>`.
