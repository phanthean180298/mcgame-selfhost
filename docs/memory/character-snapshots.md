# Copies of a character every two hours

Two backups exist. The continuous one (`cmd/dbbackup`, 14 days, about a minute behind) is for losing the whole database. The character copies are for one player who lost something.

## How it works

- `internal/application/snapshot`: a round on every even hour in Vietnam. It writes players in memory to the database first, then copies who played since the last round, 25 at a time with a pause. A copy is also taken right before a sign-in loads the character, unless one is younger than 2 hours, so the state before a theft is kept.
- `player.take_character_snapshots` reads all tables of a character in one statement and skips a character that did not change.
- `player.character_table_kinds()` lists which tables are in a copy and which are not, with the reason. **A new table with `character_id` or `pet_id` must be added there**: `TestSnapshot_EveryCharacterTableIsSorted` fails otherwise.
- Kept until the end of the next day (Vietnam time); days in `gm_settings.character_snapshot_days` (2 = today and yesterday).
- `player.character_snapshots` is UNLOGGED. Gain: copies add nothing to the continuous backup. Loss: they are gone after a crash of Postgres and are not in a restored server.

## Going back

- Admin page, player, "Bản lưu". One item: operator. Whole character: owner. Both need a reason. The current state is copied first.
- The player must be out of the game. `PlayerCache.RunWhileOut` keeps the character from being loaded meanwhile. Small gap left: a sign-in that already read the character row but has not started loading can still write vigor and the daily login reward over the restored row.
- Nothing given to others comes back (`player.assets_given_away`): items moved to another player, materials and money given to the guild, money given in a trade. The count is held back per item kind, so it can hold back too much, never too little. A new way to give things away must be added there.
- Not changed: friends, guild, marriage, mentor, mail, ranking. Mail and gift codes taken after the copy stay marked as taken, and their gifts are lost.
- `character_resources.bag_slots` counts **pages of 30 places**, not places. Until 26 Dec 2026 both restore functions read it as places and always said the bag was full (migration `20261226035335`). Tried on the running game: refused while playing, 22 pieces came back, a second try was refused.
- An item restored from a copy keeps its id, and `restore_deleted_item` refuses an item that came back that way.

## Measured on 25 Dec 2026

5,000 made-up characters, copied from the 6 with the most items, in a separate Postgres: 42 s of database work for a round, 34 s when nothing changed, 113 MB for one copy of each, 1 MB of change log or less. Worst case of 12 rounds a day kept 2 days: about 2.7 GB.

## State of the continuous backup

`dbbackup` writes `public.backup_status` each minute; the page `/dashboard/backup` shows it and warns after 5 minutes without a good round.

On 25 Dec 2026 from 03:17 to 07:32 every backup round failed with "Operation not permitted". The database could not open its own files either, so nobody could play. It began in the minute the Claude desktop app relaunched. Likely cause: macOS dropped the permission on the Documents folder for the Docker virtual machine (colima), whose data lives in that folder. Not proven. It cannot happen on a Linux host.
