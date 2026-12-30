# Automatic player (Trợ Lý Nhiệm Vụ)

The side button "Trợ lý" of client-web opens the window "Trợ Lý Nhiệm Vụ" (until 30/12 "Tự động"), which plays quests by itself. The name is a proposal, kept in `ASSISTANT` in `autoPanel.ts` and in the button of `sideMenu.ts`; "Ủy thác" was avoided because the window for time offline has it. How to fight is a separate matter since 30/12: the side button "Auto" opens the window of the original, "Tự động chiến đấu" (`autoFightPanel.ts`). It replaces nothing on the server: every step is a call a player could make by hand, and the server checks it in the same way. No reward or odds were changed; the owner set two daily limits (30/12): 3 runs of each dungeon and 50 bounties.

## Parts
- `client-web/tools/pack/auto.ts` packs `data/auto.json` (about 300 KB): quest rules, givers and their places, people to fight, drops, paid rides, loops. Part of `pnpm pictures words`.
- `client-web/src/game/auto.ts` plans the next step (`nextJob`) and the way there (`reachFrom`). It has no side effects.
- `client-web/src/auto.ts` runs the plan. `client-web/src/ui/autoPanel.ts` is the window; its choices stay in localStorage under `auto`. `Fight.assistant` is set while a run is on.
- `internal/application/quest/loop_trial.go` pairs the champions of the Tu Luyện loop (NPC 1152 to 1157) with quests 7532 to 7537. Their rows name no quest, so before this they could not be fought.
- `client-web/src/ui/autoBar.ts` is the small box at the left with "Tạm dừng" / "Tiếp tục" and "Dừng". It shows while a run is on and the window is closed, in fights too; a press on its words opens the window. It can be dragged by mouse or touch (`dragBox.ts`), stays on the screen and keeps its place under `place-assistant`.

## Programs
| Program | Source | From level |
|---|---|---|
| Phụ bản | the dungeons that finish by themselves (`autotask`), second tab | 50 |
| Nhiệm vụ chính | quest types 1 and 2 | 1 |
| Nhiệm vụ phụ | quest type 4 | 1 |
| Trừ Ma | loop 16, NPC 3, 10 rounds | 50 |
| Trị An | loop 4, NPC 277, 10 rounds | 30 |
| Tu Luyện | loop 6, NPC 434, 20 rounds | 70 |
| Nhiệm vụ bảng | quest type 9, taken with `initCB` and `takeCBQuest` | by quest |
| Rèn Luyện Pet | loop 5, NPC 280, 20 rounds | 50 |
| Bang hội | loop 2, NPC 1069, 15 rounds, needs a guild | 30 |
| 200 Vòng | loop 9, NPC 48, 200 rounds | 70 |
| Boss cao cấp | handbook, strong bosses, 4 tries a day each | by boss |
| Boss Sổ Tay | handbook, 4 tries a day each | by boss |
| Ảo Ma Tháp | 400 floors, keeper 1135 on map 38, then 1136 on map 515 | 60 |
| Hành Lang | Hành Lang Vô Tận, 11 floors, gate 2309 on map 30, rooms 79 to 86 | 80 |
| Đất Rèn Luyện | Vùng Đất Rèn Luyện, 5 floors, 5 tries a day (`trialsStart`) | 130 |

Within a program: hand in, then go on with an open quest, then take a new one, the nearest first.

## Tab "Auto phụ bản" (the owner, 30 December 2026)
- The dungeons cannot be entered on this server, so a run is the "càn quét" of the original (18 to 24 minutes, also offline). One runs at a time; the next is started when it is collected. Plan: `game/dungeonRuns.ts`; the old window of the sweeps still works.
- Order: collect a finished one, start one when its thing lies in the bag, otherwise take and hand in the daily quest of NPC 200 (Tiên Lạp Thành). Other programs go on meanwhile; with nothing else to do the assistant waits and says when the run ends.
- Every run takes one entry thing and silver, in the server too (`autotask/dungeons.go`: `group`, `entry`). At most 3 runs a day of each dungeon, all difficulties together (`runs` and `runsMax` in the answer).
- The entry quest gave 1 thing, now 3 (`data_tbl_quest_award.num`), and these things stack to 3: 5239 item 3018 Mê Huyễn Động, 1464 item 293 Kho Báu Đại Mạc, 3812 item 1973 Lục Tiên Cảnh, 5003 item 2845 Liệt Diễm Thâm Uyên, 3985 item 2016 Lang Huyệt Động, 5453 item 3444 Quỷ Hút Máu, 50332 item 5973 Thế Giới Số.
- Free runs stay as in the original: none below level 100, 1 a day from 100, 2 from 120. After that a run takes one Sách Tự Động Hoàn Thành Phụ Bản (3630). Free runs for all waits for the owner's word.
- The programs Ảo Ma Tháp, Hành Lang and Đất Rèn Luyện stand in this tab too and keep their own limits.

## Bounties
The assistant takes everything it can play from the board at once, up to 25 open quests. With a colour chosen under "Treo thưởng" it then uses that Đông Huyền Lệnh Kỳ from the bag for a new board, up to 4 a day. It never buys banners.

## When it stops or waits
- Stops: low HP without medicine, full bag, nothing left to do after a second look, five defeats without a quest handed in between them.
- After a defeat it goes to the safe place of the map (`toSafe`, free) and goes on. It never uses a Hình Nhân. Without a run the player is asked as before.
- Waits: the player clicks on the map. The run goes on by itself after 10 seconds without a touch. Only the button Tạm dừng holds it until Tiếp tục.
- Leaves a quest out for this run: three failures, or five minutes of hunting without progress. The quests are read again before a failure is counted, so a late answer is none, and handing a quest in clears its failures, because the next round may bring the same one.
- Tạm dừng and Dừng also stop the walk.

## Orders without an answer
- The server sends no answer when a handler returns nil (`connection_rpc.go`). That is so for `takeQuest`, `npcFuncOther`, `npcScript`, `bossDailyBattle`, `trialsStart` and `trialsFirstKillAwardTake`. `Auto.order` therefore only listens for a refusal and goes on once a fight or another map opens, the wanted thing happened, or 2 seconds passed. `Auto.ask` is for calls with an answer.
- `onUpdateQuestKill` is not heard by the client, so the quests are read after every fight.

## After a battle
- Free healing (the owner, 26 December 2026; the original sold a reserve for it): character and pet have full health and mana after every battle (`heal_after_battle.go`, `pet_after_battle.go`). Only a character that fell in a lost battle stays down until it uses a Hình Nhân or goes to the safe place (`toSafe`), where it is full again too. The blood bag is not connected any more.
- A press on the name of the character or pet (also on the lines and crosses) fills both for free (the owner, 29 December 2026): `useBloodBag`, now `handlers/item/free_heal.go`. It takes no arguments, is refused in a battle and for a fallen character, and 500 ms must pass between two calls. The automatic player uses it too instead of medicine.
- Nobody starts a battle fallen (`application/combat/fallen.go`, every PVE and PVP start); a pet without health joins with full health. The client asks again how to get up: after a refused Hình Nhân, at sign-in, and before every walk (`Fight.standing`). After 20 seconds it goes to the safe place, as in the original. Without a Hình Nhân a second question offers one for 18 gold, which the server takes in `reliveUseItem`.
- `activePetObject` of the sign-in is the handbook of pets, not the fighting pet. The client finds that one by its state in `petList`.

## Limits
- The server drops a call repeated within 1.1 seconds, so calls of one kind are 1.3 seconds apart.
- On foot only 6 maps can be reached from map 1; with paid guides 51 of 209.
- Quests that ask for a crafted thing, for equipment, for a pet of high quality or for a rebirth level are left to the player.
- `catchable` in TBL_CREATURE is the difficulty the original shows ("Độ khó bắt pet"), 0 means never. By hand the rate is divided by it.
- `takeQuest` and `finishQuest` do not check the distance to the NPC on the server.

## Pets and shopping
- For a pet quest the client calls `autoCatch(questId)` (0 ends it, and it ends by itself after 2 minutes). While the quest is active and still misses a pet of any quality, a character alone meets only that creature, no more of them than are missing, and the catch always succeeds, at every difficulty above 0 and every level. The server reads the need from the quest each time (`internal/application/quest/auto_catch.go`). A free pet place is still needed.
- `Fight.wanted` holds the creature: the character catches and the pet guards.
- Pets of a set quality (most of 200 Vòng) stay with the original odds and are left to the player.
- The server hands in a pet of the wanted kind by itself. A quest that would take a pet the player had before the run is left out.
- Missing things are bought only when the player ticks it, only for silver, and never twice for the same step.

## Fights
- Since 30/12 every automatic fight is decided as in the original (`Battle.as` `battleAuto`, `battlePetAuto`; ours: `deedFor` in `src/game/autoFight.ts`), as Phan asked. The self-made list of skills in order ("Auto trong trận") is gone; what players had chosen there is not carried over.
- Order of a turn: own life, own mana, players of the group, pets of the group, "Tự động phòng ngự", the one chosen skill, a plain blow. Too little MP or HP for the chosen skill: a note and a plain blow. The skill of a care and a missing SP are sent without a look, so the server decides.
- An automatic fight ends after 150 turns of the character (`MOST_ROUNDS`), counted in the corner box, and is forgotten when the game is left. The count stands still during a run and while the state 1203 (fights on the spot) lasts.
- Not as in the original, because the server or a phone needs it: a press on a place chooses too (the original only drags), medicine that does not work on somebody is passed over, and a blow by hand never goes to somebody covered.
- During a run the assistant comes first: it catches pets for quests, then gives medicine (`nextMedicine` in `src/game/tactics.ts`, "Hồi HP dưới").
- The character takes medicine on its turn: for its own life first, then for the pet's, both below the chosen part, then mana below 20%. The level of the medicine is respected. The pet never spends its turn on medicine.

## Handbook bosses
- `src/game/handbook.ts` picks, `bossDailyGetData` is read before each fight and `bossDailyBattle` starts it. The bosses are packed from `internal/domain/activity/boss_config.go`, so `pnpm pictures words` has to run after a change there. The tries of a boss and of the day come with the answer of the server.
- Only bosses up to the player's level and at most 10 levels below it (the original lists those as "Có thưởng"), the highest first. It stops at the fights of the day (32, more with VIP), as the server does. The strong ones come first because they share that number.
- Chiến Thần, Ma Thần, Tà Thần and Tử Thần have no level in the data and are left to the player.

## Climbs
- `src/game/climbs.ts` knows the floors and the menu lines of the keepers, `src/climbing.ts` takes one step at a time. The levels of the floors repeat those of the server (`tower.go`, `corridor.go`, `rewards.go`) and have to change with them.
- A floor is only fought when its monsters are not above the player's level, and a floor that was not won ends that climb for the run.
- How far one came is read from the notes of the keepers ("Số tầng đã khiêu chiến: 12"), so those words must keep their form.
- After the corridor the daily bag is taken at the gate. In the training grounds the first reward of every floor is taken; the weekly one is left to the player, because it pays by the highest floor of the week and only once.
- Left out: the star palaces, which have a "Tự động" of their own on the server (`starinstance/auto_run.go`), and Phụ Bản Quỷ Hút Máu, which needs a group and whose quests are not built.

## Staying on, and scrolls
- A run switches automatic fighting on without counting it as the choice of the player, and only the player's Dừng puts it back.
- With "Dùng Tiêu Diêu Phù" ticked and a scroll in the bag, every way to another map begins with `useTransport`, the next map included (30/12: before, ways of one or two gates were walked, which Phan reported). Maps without `t` above 0 are reached from the nearest one a scroll leads to, or on foot when they are next door. Every kind of scroll counts that the server takes (`fareFor` in `game/world.ts`): with an end date, plain, for groups.
- A leader flies with the whole group (`useTransportGroup`), since any scroll carries a group (30/12). For a member the old limit of three gates stays (`ScrollSteps.grouped`), because the server takes whoever flies alone out of the group.
- Without a scroll in the bag the log says so and the character walks. The server would take 3 gold then, so the client never calls it.
- The scroll costs 15,000 silver, 10 at a time, in the shops 5 to 10. The player buys it.
