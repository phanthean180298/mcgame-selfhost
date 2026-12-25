# Automatic player (Tự động)

The side button "Auto" of client-web opens a window that plays quests by itself. It replaces nothing on the server: every step is a call a player could make by hand, and the server checks it in the same way. No reward, limit or odds were changed.

## Parts
- `client-web/tools/pack/auto.ts` packs `data/auto.json` (about 300 KB): quest rules, givers and their places, people to fight, drops, paid rides, loops. Part of `pnpm pictures words`.
- `client-web/src/game/auto.ts` plans the next step (`nextJob`) and the way there (`reachFrom`). It has no side effects.
- `client-web/src/auto.ts` runs the plan. `client-web/src/ui/autoPanel.ts` is the window; its choices stay in localStorage under `auto`.
- `internal/application/quest/loop_trial.go` pairs the champions of the Tu Luyện loop (NPC 1152 to 1157) with quests 7532 to 7537. Their rows name no quest, so before this they could not be fought.

## Programs
| Program | Source | From level |
|---|---|---|
| Nhiệm vụ chính | quest types 1 and 2 | 1 |
| Nhiệm vụ phụ | quest type 4 | 1 |
| Trừ Ma | loop 16, NPC 3, 10 rounds | 50 |
| Trị An | loop 4, NPC 277, 10 rounds | 30 |
| Tu Luyện | loop 6, NPC 434, 20 rounds | 70 |

Within a program: hand in, then go on with an open quest, then take a new one, the nearest first.

## When it stops or waits
- Stops: death, low HP without medicine, full bag, nothing left to do.
- Waits: the player clicks on the map.
- Leaves a quest out for this run: three failures, or five minutes of hunting without progress.

## Limits
- The server drops a call repeated within 1.1 seconds, so calls of one kind are 1.3 seconds apart.
- On foot only 6 maps can be reached from map 1; with paid guides 51 of 209.
- Quests that ask for a caught pet, for a thing bought or crafted, or for a rebirth level are not done yet.
- `takeQuest` and `finishQuest` do not check the distance to the NPC on the server.
