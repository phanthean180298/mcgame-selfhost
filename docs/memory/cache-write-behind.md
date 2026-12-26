# Cache Write-Behind Contract (2026-04-27, updated 2026-12-23)

## Rules added on 2026-12-23

- **Load:** `LoadPlayer` reads Postgres only. A Redis copy left by a crash can be older than the database.
- **Save:** one transaction per character (`Database.WithTx`, the transaction travels in the context). Each dirty mark carries a version and is cleared only if the version is still the one written.
- **Failed save:** the player stays in memory, also after a disconnect, and the next tick retries.
- **Write-through:** `SaveChangedAssets` runs after every RPC (`dispatcher.SetAfterCall`) and saves at once when currency or items changed. Everything else waits for the 60 second tick. Currency granted outside an RPC, such as battle timers, also waits for the tick.
- **Known gap:** new items are inserted during the RPC, before the transaction that stores their cost. A crash in those milliseconds keeps the item without the cost.
- **Shutdown:** RTMP stops and waits up to 5 seconds for sessions to close, then `centerService.Stop` waits for the running save, saves again up to 3 times and logs an error if anyone is unsaved, then the databases close.
- **Trades:** `cache.TradeExchange` plus `player.execute_trade`. Both sides and the `player.trade_logs` row are one transaction. A refused trade puts the offer back.
- **Currencies:** `player.save_character_currencies` also stores zero for a currency the character already had. Before, one spent to zero came back at the next login.
- **Adding items:** `AddItem*` checks the room first and adds everything or nothing. Shop purchases accept 1 to 99999 units and restore the wallet on any error.
- **Tests on the real database:** set `MCGAME_TEST_DB_URL`; they roll back.

## Maps inside cached objects are never changed in place (2026-12-26)

At 16:01 the server stopped with `fatal error: concurrent map writes`: two players entered one map, and both requests worked out the stats of the same cached pet. Go cannot recover from this, so every player is cut off. Cached pets, items and characters are read by the owner, by others on the map and by the saver at once.

- Change `Pet.Property` with `SetProperty` / `EditProperty`, `Item.Properties` with `SetProperty` / `EditProperties`, `Character.PMProcessData` with `SetProcessData` / `EditProcessData`. Each puts a changed copy in place of the old map. Other maps (`GuideLog`, `PetGuardData`, `BossDaily`) are replaced whole.
- Never write `x.Property[key] = value` on an object from a repository.
- `GetFollowingPet` returns a copy for showing; do not save it.

## Original contract

All `Cached*Repository.Update` methods follow strict write-behind: when the player is in `PlayerCache.activeSessions`, mark the entity dirty in the in-memory `PlayerData` and return without touching the DB. The DB flush happens only via `PlayerCache.SaveAllDirty` (driven by `appcenter.Service` on a 60s tick) or `SaveAndEvict` on disconnect. Both flush paths call the **raw delegate repo** (`c.charRepo.Update`, `c.itemRepo.Update`, etc.) — never the cached wrapper, so there is no recursion.

The `delegate.Update` fallback inside a cached repo is reserved for the offline-character case (player not in `activeSessions`, e.g., admin tooling, batch jobs).

**Why this matters at scale:** the previous `CachedCharacterRepository.Update` did `data.SetCharacter(char)` *and* `delegate.Update(...)` on every call. With ~55 handler call sites (battle end, equip, item use, level-up, guild contrib, farming, etc.), this caused 500–2000 extra full-row UPDATEs per second at 5000 players. Aligning it with the `CachedItemRepository.Update` pattern dropped expected steady-state DB query volume from ~800–3000/s to ~100–400/s, allowing the DB pool to stay at 50 instead of 200+.

**Quest repo wiring:** `cmd/gameserver/main.go` (both monolith and line modes) now wraps `questRepoBase` in `cache.NewCachedQuestRepository(playerCache, questRepoBase)`. Quest reads (`FindByCharacterAndQuest`, `FindActiveByCharacter`, etc.) hit the cache; `Update` follows the same write-behind contract. New quests (`Save` with `ID == 0`) still write through to get a DB-generated ID.

**Debug player-data dump flag:** `PlayerCache.debugLoggerLoop` (which marshals every cached player to `/app/player_cache_debug.txt` every 15s) is no longer started from `NewPlayerCache`. It is opt-in via `MCGAME_PERFORMANCE_DEBUG_LOG_PLAYER_DATA=true` (compose: `GAME_DEBUG_LOG_PLAYER_DATA`) → `cfg.Performance.DebugLogPlayerData` → explicit `playerCache.StartDebugLogger()` call in main. Default is `false` so production never pays the multi-hundred-MB serialization cost at 5000 players.

References:
- Plan: `docs/plans/2026-04-27_1_CACHE_WRITE_BEHIND_FIX.md`
- Capacity design: `PRODUCTION_DESIGN.md` §5.1, §5.2, §5.5

## Lúc rời trò chơi

- `characters.last_active` là mốc bắt đầu tính vắng mặt. Ghi khi về màn hình chọn nhân vật và khi mất kết nối (`auth/sign_out.go`, `character/sign_out.go`), lùi lại đúng phần giờ vắng mặt chưa đổi kinh nghiệm.
- Máy chủ tắt đột ngột thì mốc không được ghi, lần đó giờ đang chơi vẫn bị tính.
