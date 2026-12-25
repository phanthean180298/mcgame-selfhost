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
| Nhiệm vụ bảng | quest type 9, taken with `initCB` and `takeCBQuest` | by quest |
| Rèn Luyện Pet | loop 5, NPC 280, 20 rounds | 50 |
| Bang hội | loop 2, NPC 1069, 15 rounds, needs a guild | 30 |
| 200 Vòng | loop 9, NPC 48, 200 rounds | 70 |

Within a program: hand in, then go on with an open quest, then take a new one, the nearest first.

## When it stops or waits
- Stops: death, low HP without medicine, full bag, nothing left to do.
- Waits: the player clicks on the map.
- Leaves a quest out for this run: three failures, or five minutes of hunting without progress.

## Limits
- The server drops a call repeated within 1.1 seconds, so calls of one kind are 1.3 seconds apart.
- On foot only 6 maps can be reached from map 1; with paid guides 51 of 209.
- Quests that ask for a crafted thing, for equipment, for a pet of high quality or for a rebirth level are left to the player.
- Of the 157 guild rounds that ask for a pet, 137 ask for one whose row says it cannot be caught, and so do 32 of the 52 in Rèn Luyện Pet. The run ends on such a round.
- `takeQuest` and `finishQuest` do not check the distance to the NPC on the server.

## Pets and shopping
- For a pet quest `Fight.wanted` holds the creature. The character throws up to 12 times a fight while the pet hits only the others.
- The server hands in a pet of the wanted kind by itself. A quest that would take a pet the player had before the run is left out.
- Missing things are bought only when the player ticks it, only for silver, and never twice for the same step.
