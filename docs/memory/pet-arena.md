# Pet arena: orders, fights, films (29 Dec 2026)

## Server

- `internal/application/combat/pet_match.go` plays a fight between two teams of pets on the full fight rules (`PetMatch`), without players: full health and mana, nothing from the buffs of the owners. The carving tower uses the same code, which made it about ten floors easier than the simple sum used before. After 24 rounds the defender wins.
- The orders of a pet name a skill in the form the client shows, and whom to strike. "Vị trí cố định 1 đến 5" is read as the place from the left in the other team; the original does not explain it.
- The film of a fight is kept in `player.pet_arena_battles.battle_log` (migration `20261229110139_pet_arena_films.sql`), the last 20 of each challenger. The one who was challenged may watch it too.

## Client

- `game/petArena.ts`, `ui/petArenaPanel.ts` (window, ranks, news), `game/petOrders.ts`, `ui/petOrdersPanel.ts` (orders), `ui/petTeamPanel.ts`, `game/carving.ts`.
- A film is shown by `Fight.replay` in `src/fight.ts` after `onBattleReplay`; `watching` and `leave` end it. "Thoát" stands under the name of the map.

## Not tried

A real arena fight, tower fight and film on the running server. `getPetArenaSysMsg` answers nothing, so the news strip of the arena stays empty.
