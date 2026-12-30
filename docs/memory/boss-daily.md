# Boss Daily Panel RPC (`bossDailyGetData`)

Loot drops for daily kills run through the shared `data_tbl_boss_loot` registry — see `memory/boss-loot.md`. The daily handler tags `battle.BossCtx` after `StartPVEBattleWithMultipleEnemies` so `combat.EndBattle` can attribute the kill to the canonical `schedule_boss.nid` (resolved from `daily_boss_id`).

Client panel contract for Beast Handbook (`BossDailyPanel`) supports two data paths:

- responder result from `_core.remote.call("bossDailyGetData", new Responder(onGetData))`
- callback bridge `onOpenBossDailyPanel(payload)` in `CallBack.as`

Server compatibility implementation now provides both in one RPC call:

- returns payload directly
- also sends callback `onOpenBossDailyPanel` when connection exists

Payload shape required by panel:

- `total`: daily total quota
- `t`: current server timestamp (milliseconds)
- `data`: object containing:
  - `d`: cycle day string (`month-1|day|weekday`)
  - `n`: used count
  - `data`: per-boss progress map

Current default behavior in Go scope:

- `total = 32` plus the VIP part, `each = 4` (read by client-web, unknown to the Flash panel)
- `data.n = 0`
- `data.data = {}`
- `data.now = t`
- `data.dfd = {}`

RPC dispatcher now rate-limits `bossDailyGetData` at `1100ms`.

## Boss level preservation

Boss-flagged templates (`BossFlag > 0`) bypass `NormalizeEncounterTemplateForPlayer` so
boss-daily encounters (and any map boss with `boss_flag > 0`) keep their configured level.
Wild encounters (`BossFlag == 0`) continue to be clamped to `playerLevel + 5` via
`clampEncounterLevel`. The fix is in `internal/application/combat/npc_stats.go:37-51`.

- `boss_flag = 1`: main boss row — level preserved
- `boss_flag = 2`: minion row — level preserved (minions of a level-160 boss spawn at 160)

The Flash client relies on receiving the true configured boss level to run its own
`script_npc_level` under-leveled-reward penalty check.

## World boss ↔ daily entry mapping

Each daily boss in `BossDailyConfigs` (`internal/domain/activity/boss_config.go`) has a twin
`data.data_tbl_npc` row that shares the Vietnamese name. The two rows differ:

- **Daily row** (e.g. id 2204): `type=19` (`NPCTypeStoryBattle`, a few are 10), `pos_map_id=200`
  (virtual instance), spawns the `【Sổ Tay Ma Thú】` creature variant via
  `data_tbl_npc_creature.nid=<daily_id>` with richer EXP. Fought only through
  `bossDailyBattle(<daily_id>)`.
- **World row** (e.g. id 706): `type=10` (`NPCTypeBattle`), `pos_map_id` is a real map,
  spawns the un-suffixed world creature template via `data_tbl_npc_creature.nid=<world_id>`.
  Fought by clicking the NPC on the live map — but only when an active quest matches it;
  otherwise `ClickNpc` falls through to `npcFuncInit state=-1`.

Click-to-fight without a quest is **not implemented** today: world bosses with wired
`data_tbl_npc_creature` rows (NPC 706 → cid 348, etc.) cannot trigger their encounter from
a plain click. See `docs/research/2026-05-14_01_BOSS_DAILY_NPC_MAPPING_RESEARCH.md` for the
full 58-row table and the four daily-only entries (2218 Thủy Tinh Bào lv55, 2275 Mehdi
Urboss, 2567 Buli, 2568 Bula) that have no world counterpart, plus the `WildList` cluster
whose world rows also live on `pos_map_id=200`.

## Fights a day (owner, 29 Dec 2026)

- Each boss, high ones too, 4 times a day. All bosses together 32 times a day. The server refuses the fifth and the 33rd; before, 16 was only shown and never enforced.
- This replaces the rest of 8 hours of the 17 super bosses (rule of 25 Dec). The map bosses keep their own 1 hour.
- VIP adds to the total only: right 29 of `data_tbl_pm_right` ("Tăng số lần Sổ Tay Ma Thú"), the original's numbers: VIP 3 to 5 +1, VIP 6 to 8 +2, VIP 9 +3. The 4 of one boss stay.
- A fight counts when it starts, won or lost.
- `public.game_tuning`: `handbook_boss_daily` (4) and `handbook_total_daily` (32), category `events`, edited on the admin page Game Config, tab Game tuning. They work at once, without a restart. Missing or negative values fall back to 4 and 32; 0 closes the handbook.
- The Flash panel has its own fixed table of tries and still shows the old ones.

## The quick fight is closed (25 Dec 2026)

`bossDailyFinishByCard` always refuses with "Chiến đấu nhanh hiện chưa mở." Before, it took no ticket (item 7012) and no turn and gave no reward, but filled the activity diary on every call. Writing it for real means: take one ticket, use one turn or start the 8 hours, and give the loot and experience of the fight.

## Strength from the table of Phan (29 December 2026)

`internal/application/combat/handbook_boss.go` holds health and attack of all 79 bosses and of their helpers, by the NPC of the handbook, from a table Phan measured on a server of reference with lowered difficulty. `NPCTroop` puts them on after the numbers of the creature. Bosses on the maps have other NPC numbers and keep theirs.

- High bosses (STCC) from Ma Chiến up: damage x 1.5, helpers too. One constant, `highBossScale`. The health is raised only for the four gods (2265 to 2268).
- Damage is scaled by `DamageScale` of the fighter, at the end of the damage formula, so 1.5 is exact against any defence.
- Attack was solved backwards from the hits, see the note at the top of the file. Up to level 90 no hits were measured, so the attack of the data stays (Thạch Yêu apart).
- Troops of the common bosses (number and kind of helpers) were left as our data has them.

## High bosses as read on the server of reference (29 December 2026)

Phan: "Bảng sổ tay cao cấp cứ theo nãy train ở acc Ngạo Thiên". `internal/application/combat/handbook_lineup.go` holds who stands in the 13 fights, their level, health and MP, and replaces the rows of `data_tbl_npc_creature` in `NPCTroop`; no database change. `handbook_lineup_test.go` keeps the readings a second time, so an accidental change fails.

- Not in it: the four gods (Phan keeps ours).
- Levels: Ma Chiến 110, Buli and Bula 160. The others as in the data.
- Helpers hit like the helpers that stood there before (attack of `handbook_boss.go`, x 1.5) and use the skills of `data_tbl_creature_skill`. 72 Cột Ma Thần has the skills of creature 817, Tiểu Tốt Tula has Dã Thú Cuồng Vũ level 3 (3303). Ma Toái and Buli-Ảo Thân Ma Ảnh have none and strike plainly.
- The experience of a troop is the same as before, shared by its members. Money grows with the number of monsters, as everywhere.
- Not read: health of Kiếm Thánh and Thánh Đạo Sư (that of Ma Thánh used), number of Ma Toái (7 or 8, 8 used). Fernando by Phan's word. Second look wished: Quỷ Vương and Thạch Yêu.
- A Tạc Đạn loses 30% of the health it has at that moment with each blow (skill 3916), approved by Phan and done on 30 December 2026. Skill 3625 (Nắp Ấm Tinh, Dung Nham Cầu) works the same. The blow is as strong as 30% of its maximum health, before the defence of the target; whether that too should follow the current health was asked on 30 December.
