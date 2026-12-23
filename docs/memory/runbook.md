# Runbook

First: `docker ps`, `docker logs --tail 100 mcgame-server`, `docker logs mcgame-watchdog`. The alert names the broken part.

## Database disk full
1. `df -h`, then `du -sh docker/volumes/db/data docker/backups docker/volumes/db/data.before-*`.
2. Move old dumps and `data.before-*` to another disk. Never delete inside `docker/volumes/db/data`.
3. Saves are retried every minute, so players keep their progress if the game server stays up. Do not restart it before saves work.

## Redis dead
1. `docker start mcgame-redis`. Players stay in memory; sign-in, sessions and once-only codes need Redis.
2. If its data is damaged: stop the game server first (it saves everyone), then empty Redis, then start both.

## Saves failing (`saves` in the alert)
1. Search the server log for `Failed to persist player data`. The error names the character and the cause.
2. Database down: fix it and wait one minute. One character only: fix that row, the next round takes it.
3. **Do not restart the game server while saves fail.** Unsaved progress lives only in its memory.

## Items or currency duplicated (`ledger` in the alert, or a report)
1. Close the feature's button in the dashboard, or stop the server if the source is unknown.
2. `select * from player.check_currency_ledger();` then read `player.currency_ledger` and `player.item_ledger` of the characters by time and reason.
3. Ban or correct through the dashboard so the GM log has it. Ledgers cannot be edited.
4. Restore the whole database only if hundreds of players are affected: everyone loses the time since that moment.

## Leaked secret
Follow `docs/memory/secret-rotation.md`. A leaked `docker/backup-private.key`: move it aside, empty `BACKUP_PUBLIC_KEY`, run `make game up`, and treat the old archive as readable by others.

## Attack on the network
1. Turn on the hosting provider's protection first; this machine cannot absorb a flood.
2. Block sources at the provider or firewall, and lower `GAME_RTMP_MAX_CONNECTIONS` so those inside can keep playing.
3. Keep ports 3000, 8000, 54322 and 54323 bound to 127.0.0.1.

## Restore
`make game pitr-verify AT=...` first, look at the result, then `make game pitr-restore AT=...`. On an empty machine: clone the repository, put back `docker/.env` and `docker/backup-private.key`, copy the archive to `BACKUP_DIR`, pass `CLUSTER=<id>`, build the image with `docker compose build db-backup`, then `make game pitr-restore`.
