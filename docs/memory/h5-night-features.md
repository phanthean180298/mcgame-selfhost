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

`Battle.OnEnded` runs once when a battle ends; `openMenuBattle` opens a battle that starts from a panel (daily boss, trials).

Not done, data missing:
- Monster hearts (Ma Tâm): nothing in the data drops or sells hearts, so merging, holes and boxes have no use yet.
- Kỳ Linh: attribute lists and costs are in `QiLingPanel.as`, the maximum values are not.
- Skill levels of a magic weapon are not written back to the weapon.
