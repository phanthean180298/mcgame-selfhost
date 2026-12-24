# Star Instance System (Tinh Giới Thập Nhị Cung)

Feature implemented on branch `feat/star-tinhcung`. Boss-fight side of the star system that awards `starPnt` (currency 240).

## Overview

12×12 PvE instance grid (144 fights). 5 free daily attempts per player, up to +5 purchased with gold. Wins persist a lifetime monotonic best score and award `starPnt` currency.

## Application Package

`internal/application/starinstance/`

- `service.go` — main `Service` struct with `charRepo`, `featureRepo`, `starService`, `nowFunc`
- `state.go` — `WarMapState` struct + `ToMap()` + `WarMapStateFromMap()` + `defaultWarMapState()`
- `scoring.go` — `ComputeScore(deaths int, elapsedSec int64) int`
- `reward.go` — `StarPntForLevel(level int) int` = `level * 10`
- `service_test.go` — 11 unit tests with fake repos

Key design decisions:

- `starPnt per win = level × 10` (L1=10 to L12=120)
- prizes come from the original table: `data_tbl_plan` rows with `st` = `10-<palace>-<level>` (612 rows, all 144 fights). Each row has its own chance `r`; `ti` 29 is an item, 98 a medal; `b` 1 is bound. Level 1 gives 1 shard, level 12 gives 120, levels 10-12 can add Hoa Tinh Tú, and medals 34 and 372 have a small chance. Rows with chance 0 (the palace medals 3340-3350) are never given.
- a full bag sends the item prizes to the mail (`starinstance/reward.go`)
- Score = `100 - deaths*20 - clamp(elapsedSeconds/3, 0, 50)`, clamped [0,100]; a win is worth at least 1, because "won" is read from the score
- Party: every member spends 1 attempt AND earns full starPnt on win
- Gold cost to buy extra attempt = `(currentSmax - 4) * 10`

## The fight (2026-12-24)

- `clickWarMap` opens the fight itself: `starinstance.ClickWarMap` checks everyone, then calls `StartPalaceFight` (`handlers/combat/star_palace.go`), and only then spends the attempts. Before, an attempt was spent and no fight ever started.
- Who stands in a palace: `application/starinstance/palace.go`, the creatures the data names after the palaces (453-464, guards 1153-1167). Estimate: one guard of each kind.
- Monster level is the required level of the star of that palace and level (80, 85 ... 135). Estimate. Stats use the shared creature formula: at level 80 each has about 3.09 million HP and kills a level 80 character without gear in one hit.
- Only group members who are online, on the same map, alive and not AFK join and pay an attempt.
- Client contract: `onBattleStart.warMap` = true shows the starry sky; the last action needs `type` 1 with `result` 1 to open the report; `s.time` is in milliseconds; star points go through `onUPP {starPnt}` (`setStarPoint` does not exist in the client).
- The two bosses of Song Tử are named immune by the data: 460 takes no physical damage, 1161 no magic damage (`IsImmune`). A fighter with one kind of damage cannot win there alone.
- Checked against the data for all 12 palaces: creatures, stars (levels 1-12, required level 80-135) and shards (3316-3327).
- Monsters only use the basic attack, also the guards named "Ma Pháp"; the data gives them no skills.
- Tested in game: win and loss at palace 1 level 1; the Song Tử immunity (physical does nothing to 460, magic nothing to 1161; the fight ends as a loss after 30 rounds). The other palaces are not played yet.
- The client opens a palace only when the star's `finishDate` is -1 (at rest) or in the future. The server saves 0 for a star at rest and sends -1 (`StarSlot.WireFinishDate`).

## Automatic run (2026-12-24, played in the H5 client at palace 1 level 1)

- Button "Tự động" on the star map: `initTaskSweepPanelByClient(0, level, palace, 3)`, answered with callback `initTaskSweepPanel`. Then the shared panel calls `taskSweepSure(id, _, fights, 1)`, `taskSweepEnd`, `taskSweepCancel`, `taskFinishByGold(id, mode, fights, ...)`, `taskSweepLeftTimeCheck`. Task id = 100 + palace. `handlers/quest/auto_loop.go` hands ids 101-112 to `palace_run.go`; logic in `application/starinstance/auto_run.go`.
- `autoTaskSweepSure` / `autoTaskSweepCancel` in the client are dead code. The same panel call with type 1 is for dungeons and stays closed.
- From the client: 3 minutes a fight, no silver, 1 free bag slot, alone, only after a win at that difficulty; gold = minutes left x 0.5, rounded up, at least 1. The start call does not carry the difficulty, so it is saved when the panel opens.
- Each fight uses one daily attempt, taken at the start. Stopping pays the finished fights and gives the other attempts back on the same day. A run goes on while the player is offline. Only one automatic run at a time, together with the loop quests.
- Pay per fight: the same experience, bound silver, star points and prizes as a win by hand; the active pet gets half of the experience.
- State: `character_activity_states`, activity `star_auto_run`, saved by version.

## Storage

Reuses `player.character_feature_states` JSONB with `feature_key='star_instance'`. No new DB migration needed.

State shape:

```json
{"scores":{"1":{"1":85,"3":60},...}, "dailyMax":5, "dailyUsed":2, "resetCycle":20260511}
```

`resetCycle` is `YYYYMMDD` integer. Lazy reset on read (same pattern as boss_daily_service.go:56-64).

## Handler Package

`internal/presentation/rtmp/handlers/starinstance/`

- `handler.go` — `Handler` struct, `NewHandler`, `RegisterHandlers`
- `get.go` — `GetWarMap` → returns `{d: {level: {sid: score}}, s: {smax, snum}}`
- `click.go` — `ClickWarMap(sid, level)` → validates all party members first, then increments snum
- `add_time.go` — `AddWarMapTime(currentMax)` → deducts gold, bumps smax, pushes `updateWarMapStatus`
- `errors.go` — Vietnamese error sentinel map

Party resolution: `groupService.GetGroupByMember(ctx, leaderID)` — requires `SetGroupService()`.

## Combat Handler Integration

`internal/presentation/rtmp/handlers/combat/handler.go`:

- Added `starInstanceService *appstarinstance.Service` field
- Added `SetStarInstanceService()` setter

`internal/presentation/rtmp/handlers/combat/battle.go` `EndBattle`:

- Before shared cleanup, detects `battle.BattleType == BattleTypeStarInstance`
- Counts deaths (`Participant.Side == SidePlayer && CurrentHP <= 0`)
- Calls `starInstanceService.OnBattleEnd()`
- Pushes `setStarPoint(newValue)` callback
- Captures response `{r, s:{id,level,score,time,die}}`
- All shared cleanup (ClearBattleDeadlines, ClearBattle, onSetCharState, etc.) runs BEFORE returning
- Returns captured star-instance response instead of default rewards shape

## Domain Changes

`internal/domain/combat/battle.go`:

- Added `BattleTypeStarInstance BattleType = 5`
- Added `WarMapSid int` and `WarMapLevel int` fields to `Battle` struct (after `LogID`)

`clickWarMap` handler sets these when it calls combat service to start the battle.

## Wire Contracts

```
getWarMap → {d:{level:{sid:score},...}, s:{smax:int, snum:int}}
clickWarMap → {c:1} | {c:-2 star too low | -3 level before not won | -5 no attempts left, d:{id, name}} | {c:0}
addWarMapTime → 0 | newSmax (int, not object)
battlePlayEnd (star) → {r:1, s:{id,level,score,time,die}} | {r:0}
server push updateWarMapStatus → {smax:int} or {snum:int}
server push setStarPoint → int
```

## Wiring in main.go

Two sites: monolith (~line 503) and line-server (~line 1082):

```go
starInstanceService := appstarinstance.NewService(characterRepo, statFeatureRepo, starService, log)
starInstanceHandler := starinstancehandler.NewHandler(starInstanceService, starService, characterRepo, log)
starInstanceHandler.SetGroupService(groupService)
starInstanceHandler.RegisterHandlers(dispatcher)
combatHandler.SetStarInstanceService(starInstanceService)
```

## Rate Limits (dispatcher.go)

```go
d.rateLimits["getWarMap"]    = 1000 * time.Millisecond
d.rateLimits["clickWarMap"]  = 500 * time.Millisecond
d.rateLimits["addWarMapTime"] = 500 * time.Millisecond
```

## quietMethods Status

`getWarMap`, `clickWarMap`, `addWarMapTime` are **NOT** in `quietMethods` — left verbose for development. Ask user before silencing.

## Security Notes

- `sid` and `level` validated `∈ [1,12]` at handler boundary
- `smax` hard-capped at 10 server-side
- Cultivation gate re-derived via `starService.Load()` — never trusted from client
- `starPnt` is server-set only
- All party members validated before any state mutation
- No raw `err.Error()` sent to client

## Out of Scope (deferred)

- `openStarInsMap` server-push
- `data_tbl_war_map.reward_star_pnt` column (formula lives in code)
- VIP overrides for daily attempt cap

## Difficulty (decided 2026-12-24)

Phan keeps the palace difficulty as it is. Players are meant to get through by raising their own strength (rebirth, evolution and the like), so do not weaken the bosses.
