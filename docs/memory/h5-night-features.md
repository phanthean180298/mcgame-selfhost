# Features opened on 2026-12-23 for the H5 build

Guesses are marked **guess**: the client does not carry the original number.

| Feature | Code | Notes |
|---|---|---|
| Find back, daily counts | quest handlers | pays experience only |
| Autotask | `internal/application/autotask` | experience and bound silver; dungeon 16 closed; no refund for cancelled sweeps |
| Activity state store | `internal/domain/activity/state.go`, `player.character_activity_states` | versioned JSON per character and activity; Save fails when the version moved |
| Wings and feathers | `internal/application/item/wing.go`, `feather.go`, `handlers/item/wing*.go`, `feather.go` | level-up of Linh Phiến/Linh Vũ missing (no cost table) |
| Pet equipment | `internal/application/item/pet_equipment.go`, `color_roll.go` | level, colour, prefix, bind, repair (`repairPetEqu`) |
| Sublimation | `internal/application/item/sublimation.go` | +1% per failed try (**guess**); dust 4841 has no auto-buy (price unknown) |
| Blood bag | `internal/application/bloodbag` | client calls `useBloodBag` after battle; push `onUPP {ep}` |
| Guild invite | `handlers/guild/invite.go` | |
| Skill costs | `internal/application/skill/pay.go` | `skillLearnByClient` now takes the experience, silver and contribution the panel shows, one level at a time, and refuses a skill that was never learned. Guild skills need the level opened by the guild |
| Trials (Vùng Đất Rèn Luyện) | `internal/application/trials`, `handlers/activity/trials.go` | rewards from the client; battle opens from the panel. **Guess**: monster teams, levels 130–170, score = HP% left. Second weekly reward by gold refused (price unknown) |
| PVP rooms (Chiến Trường Dũng Sĩ) | `internal/application/pvproom`, `handlers/pk/room.go`, `room_play.go`, `StartTeamPVPBattle` | rooms of three, matched by team size, level 50+. **Guess**: win 3 points, loss 1. In memory only; no medal and no weekly ranking yet. A fight between two rooms was tested in unit tests only |
| Maze (Mê Trận) | `internal/application/maze`, `handlers/activity/maze*.go`, `handlers/scene/maze_gate.go` | board 6 x 9, events and weights from the data. The server makes the portals (ids 900000 + cell) and pushes them when the client calls `createBoss`. **Guess**: 1 entry a day, 3 free refreshes then 10 gold with 50% success, 3 skips, monster teams, quiz 0.5 x base experience per right answer, portal places. The quiz trusts the client's count, one answer at a time. Left out: discount shop and treasure cards (contents unknown), maze badge (no such item), merit for reborn players |
| Festival games, crystal cards, Magic Fair (eight games) | `handlers/activity/minigame*.go`, `internal/application/minigame` | **Guess**: rewards, scoring rules, one play a day each. Results of the festival games come from the client |
| Imprint book, explorer medal by gold | `internal/application/imprint`, `handlers/activity/imprint.go` | paid prices charged as gold x10; explorer medal: points are spent into the progress of the next level, 50 or 500 progress by gold, as the client texts say; crit chances are not stated, so there are none |
| Secret Realm, nine boss floors, gem contest | `application/treasurehunt`, `nineboss`, `handlers/activity` | **Guess**: teams, chest contents, prices, 5 points per gem |
| Daily activity book | `internal/application/quest/diary.go`, `activity/daily_progress.go` | handlers count a task with `ctx.RecordDaily(task)`. Not counted: dungeon 41 (its last quest is unknown) |
| Training course | `internal/application/training` | **Guess**: lasts one calendar month. Boxes 6524-6526 and 6734 cannot be opened yet |
| Endless Corridor (Hành Lang Vô Tận) | `internal/application/corridor`, `handlers/activity/corridor.go`, `handlers/npc/corridor.go` | 11 floors over maps 79–86, group fight at the lowest beaten floor + 1, started by the leader. **Guess**: monsters per floor, levels, daily bags of floors 1–8 |
| Phantom tower | `internal/application/tower`, `handlers/activity/tower*.go` | **Guess**: guards level 60 + 1 per 3 floors, experience and essence chances. Taking a seat uses the first pet of each team, simulated, no replay |
| Live quiz (Đố Vui) | `internal/application/quizshow` | 12:30 and 20:00, sign-up 5 minutes before (**guess**). A full round was not played |
| Temporary bag | `handlers/item/tempbag_move.go`, `application/item/tempbag_login.go` | positions count from 1 |
| Delete and restore a character | `handlers/auth/delete_character.go` | soft mark, never erased; needs the second password |
| Decoration shapes | `application/dress/deco_show.go`, `handlers/dress/deco_show.go` | vessels, owned shapes and character runes now add stats; runes in even places belong to the pet and add nothing yet |
| Monster hearts (Ma Tâm) | `internal/application/monsterheart` | item `propl_num` = heart id, drops come from `data_tbl_creature_loot`. A combination needs every hole of its group filled, takes the weakest colour and is worth `p_num1` x summed talent x vessel ratio. **Guess**: a heart also adds its own stat; one crystal per protected try. Choice boxes 5842-5849, 5886, 5889, 5890 do not open |
| Kỳ Linh (equipment spirit lines) | `application/item/spirit_forge.go`, `handlers/item/spirit_forge.go` | item `flag2`. **Guess**: highest value of every stat, 2% chance of a full line, no stat twice on one item, and the bonus of full lines raises only Kỳ Linh values |
| Pet contract, handbook, evolution, feather | `application/statfeature/pet_growth.go`, `application/pet/growth.go`, `domain/pet/feather.go`, `handlers/item/pet_growth.go` | states `contract_pet`, `active_pet`; feather stage in the pet property `envoInfo`. The old `contractPet` gave free pets and is gone. **Guess**: 10 contract experience per try, a missing stone costs 1 gold, the contract percentages go to the character, handbook bonuses only to the battle pet |
| Pet workshop: stars, fusion, senior fusion, washing, points, illusion | `domain/pet/workshop.go`, `application/pet/workshop.go`, `handlers/item/pet_workshop.go`, `pet_illusion.go` | the old calls took no items and always worked. Odds are the client tables. `Apt*Ex` columns hold spent attribute points; the illusion shown as `apt*Ex` is in the pet property `illusion`. Own aptitude, not the creature's, now feeds the stats. **Guess**: a pill adds its power / 100 to the growth, fused growth is random in the next color |
| Natural energy (elements) | `application/astrology/`, `handlers/astrology/` | noon to noon cycle, 12 free picks and 10 free refreshes, then 5+n and 5 gold; a formula needs the last picks in order; peeking 180/280/380 gold. **Guess**: formulas are drawn per character (the original shares them), only the first finished formula of a cycle pays x10, record list empty |
| Couple ranking, clearing a mineral | `application/marriage/service.go`, `application/farm/clear_mineral.go` | ranked by intimacy, 480 couples at most; a slot in its waiting time cannot be cleared |
| Dye room, pet element, ten deco tries, settings reset, skip all guides | `handlers/item/dye.go`, `handlers/dress/deco_hole_ten.go`, `handlers/auth/reset_settings.go` | color in process data / pet property `dye`; other players see a new color after the next map change. Takes 3 flowers as the client checks, the text says 5 |
| Teacher and student | `application/mentor`, `handlers/social/teacher_student*.go` | activity state `mentor`. **Guess**: teacher rank 1 comes with level 30 without the quest, career points per reported level = client table BASIC_GET_EXP, no reward bags on reporting |
| Star Palace title (own words) | `domain/character/star_title.go`, `handlers/title/custom.go` | `setCustomTitle`, 450 star points, one month (`player.grant_title_until`). The words sit in the process data; `actTN` / `tname` carry them to other players |
| Free gem swap for PM 3+, buy-and-use from the minimap menus | `handlers/item/gem_swap.go` | `pmJewelExchage` (gems 55-59 and 60-64, result bound), `useItemGoldByShopId` (ordinary shop purchase, then `useItem`) |
| Watching a player's battle | `handlers/combat/spectator.go` | `startWatch` → `onWatch`, rounds, then `onWatchEnd`. Same map and channel only |

`Battle.OnEnded` runs once when a battle ends; `openMenuBattle` opens a battle that starts from a panel (daily boss, trials).

Not done, data missing:
- Skill levels of a magic weapon are not written back to the weapon.
- Daily login gift (`getLoginAward`): which row of the plan table is the gift is unknown.
- Point lotteries stay off: Lật Bài Truyền Thuyết (40), Mileage Bingo (62).
- Pet check (23 Dec): family skill books ("Yếu Quyết Hệ ...") draw a random skill from the list in the book's description, among those the pet can learn and lacks (never failing is a guess). The next level of a pet skill is found by name, not by id + 1. Two activity starter stubs no longer hide the real `initPRSPanel` and `stoneSealGetData`; the dispatcher warns at start when an RPC is registered twice.
- Maze gates need `"layer": 0` in their data, or the client draws nothing and leaving the maze ends in a black map. The settings reset writes the hiding switches (`he`, `hm`, `hc`, `hn`, `dressHide`) as off, although the client ticks every box: ticked `hm` leaves every NPC at "loading...".
- Not usable, data missing: wing dye (its gem is in no item table), changing the reborn look, the recommendation NPC (`confirmTutor`).

## Added on 2026-12-24

- Timed events: `internal/application/{tripletown,gemplaza,tula,mirage}` hold the rules and a one-second clock (`Run`), `handlers/activity/{triple_town,gem_plaza,tula,mirage}*.go` the requests. Shared: `application/teamevent` (awards saved per day through `activity.States`) and `handlers/activity/team_event.go`. The icon shows by `startedActivityService.SetHours`; the row of `data_tbl_activity` needs `enable=true, flag=1`. NPC menus are in `handlers/npc/team_events.go`.
- Handlers in `backlog_panels.go` are registered last and replace real ones of the same name: delete the stub when a method gets a real handler.
- Mirage: monsters, chests and gates carry ids from 820000 and 830000; `hitNpc` (sent by the client when a roaming monster touches the player), `clickNpc` (chests) and `TakeMazeGate` ask for them before the fixed map data. They are drawn with `onNpcOn` and removed with `onNpcOff`.
- `data_tbl_npc.script_off` holds original server scripts of some monsters (1771-1775, 1854, 1855, 2072-2074, 2119-2122): a real source for drops and rewards.
- `data_tbl_plan.st` numbers run in the order the original server wrote its gifts. They are not item ids. A bag is matched only when its contents name it (medals, for example).
- Wedding hall, PK rules per map and real battles in the carve space are done; see the estimates file for numbers without a source.
- Loops that run on their own (`application/quest/auto_loop*.go`, `handlers/quest/auto_loop.go`, NPC 434 and 929): tasks 51 (practice, 20 rounds) and 52 (divine, 10 rounds) of the client table `GamePredef.TASK`. State key `auto_loop`. Task 51 needs one full loop done by hand after this change went live (older finishes were not recorded); task 52 needs VIP right 33. Closing the panel stops the run and pays the finished rounds. Star palace tasks 101-112 are not done.
- Five loops (guild, order, pet, practice, demon) can be taken again on the next day, as their notes say, not after the 600 seconds of their row (`application/quest/loop_day.go`).
- Chu Ma Điện (`application/demonhall`, `handlers/activity/demon_hall*.go`): map 2005, daily 13:00-13:05 through NPC 1776, out through NPC 1778. Monster ids from 840000. Clicks and touches on event monsters go through `ClickEventMonster` / `HitEventMonster`. Rewards are the original scripts of NPC 1771-1775. Not run in a live game yet: it needs three characters of level 120 at 13:00.
- Checked live on 24 Dec: the shop's first page, the real spirit points at NPC 937, task 51 finished with gold (20 rounds paid once, a second try on the same day refused). The run by the clock is covered by unit tests only.
- Bảo Vệ Vô Ưu (`application/outbreak`, `handlers/activity/outbreak*.go`): pirates on seven open maps, Sunday to Thursday 19:00-20:00. Monster ids from 850000. No entry step: players on the maps see them through `ShowMazeGates`. Unit tested, not run in a live game yet.
- Ma Binh Giáng Thế (`application/outbreak/horde.go`, `handlers/activity/outbreak_horde.go`): same engine as the pirates with its own Plan, ids from 860000, daily wins in the activity state `horde`. Unit tested, not run in a live game yet.
- Boss Thế Giới (`application/worldboss`, `handlers/activity/world_boss*.go`): `canEnterWbMap` moved from scene to activity. The shared life is lowered in `battle.OnEnded` by what the fight took off the boss; no combat code changed. `initWbView` must be sent after the map has loaded (from `ShowMazeGates`), because the client takes the current map as the boss map. Unit tested, not run in a live game yet.
