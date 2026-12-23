# Server state

Generated 2026-12-23 from the code. Refresh the RPC numbers with:

```bash
go build -o bin/rpccoverage ./cmd/rpccoverage && bin/rpccoverage
```

The tool lists every missing name. This file only groups them. Per-feature notes: `docs/PROJECT_KNOWLEDGE_BASE.md`.

## RPC coverage

| | Count |
|---|---|
| RPC names the client calls | 821 |
| Real handler | 377 |
| Starter data only (`handlers/activity/backlog_panels.go`): the panel opens, nothing is saved | 38 |
| Empty reply (`handlers/stub`): `auctionSearch`, `getDailyOnlineAct`, `getLimitTimeShop`, `inInstanceMap`, `submitAddict` | 5 |
| Missing: the server answers "method not found" | 401 |

A real handler means the name is registered to feature code. It does not mean the feature was tested with the client.

`getCharStateClient`, `initPRSPanel` and `stoneSealGetData` are registered both as real and as placeholder; the last registration wins.

## Core loop, present in code

Login and characters, scenes and movement, items and equipment, crafting, turn-based combat, quests, pets and pet arena, groups, guilds, shop and VIP, trade, chat, relationships, marriage records, magic weapons, costumes, titles, achievements, farm and life skills, zodiac stars and star instance, constellation panel, war sprite, magic crystal, runes, pet talent stones, stone seal, medals, soul, mounts, daily sign-in, daily tasks, schedule bosses, boss loot, runtime config, admin API and dashboard.

## Partial

| Area | Missing part | Where |
|---|---|---|
| Item effects | 15 item types only answer "not supported": 510, 511, 514, 515, 517, 518, 519, 521, 522, 523, 524, 525, 527, 551, 552 | `internal/application/item/service.go` (`phase4Stubs`) |
| Tutor NPC | `handleNpcTutor` does nothing | `handlers/npc/npc_func_other.go` |
| Send Combine | Purchase counters live in memory and reset on restart | `handlers/activity/send_combine_buy.go` |
| Lottery | Bags work; `lotteryByClient`, `luckDrawByClient` are missing | `handlers/lotto` |
| PvP | Duels work; room calls (`createPVPRoom`, `initPVPRoom`, …) are missing | `handlers/pk` |

## Missing areas

| Area | Example calls |
|---|---|
| Auction | `auctionBid`, `auctionBidMax` |
| Mail | `takeMail`, `delMail`, `delMails`, `showMailP` |
| World boss | `wbAutoBattle`, `wbStrongBattle`, `wbReliveNow`, `takeWbAward` |
| Bloody battle | `getBloodyBattleInfo`, `getBBPersonalScore`, `bbTransToSafe` |
| Cross-server contention and team PK | `crossContention*`, `teamCrossPK*`, `crossPK*` |
| Monster challenge zone | `startFightMCZD`, `MCZDAddMoreTime` |
| Wings | `addWingFeather`, `addWingStar`, `newWingAdvanced`, `wingJoin` |
| Decoration | `initDecoratePanel`, `activeDecoShow`, `addDecoHoleLevelTenTimes` |
| Maze and trials | `enterMaze`, `mazeConfirm`, `trialsStart`, `trialsAwardTake` |
| Auto task and sweep | `autoTaskStart`, `taskSweepSure`, `taskFinishByGold` |
| Treasure hunt | `SecretTreasureHuntGo`, `autoPlaySecretTreasureHunt` |
| Find back | `findBackXuanShangFree`, `findBackChongWu`, … |
| Paid gifts and welfare | `buyContiGift`, `buyMonthWelfareItem`, `playMonthWelfareTurnTable*` |
| Seasonal and mini games | `tripleTown*`, `horseRace*`, `monopoly*`, `wasteland*`, `dota*`, `hula*`, `XCDS*`, World Cup, anniversary |
| Magic cube, feathers, monster heart upgrade | `changeMagicCube`, `featherMix`, `upgradeMonsterHeartItem` |

## Security and operations

Open work and its status: `docs/memory/production-goal.md`.
