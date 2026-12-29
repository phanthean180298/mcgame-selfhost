# Farm & Life Skill (Trồng Trọt)

## Farm & Harvest Domain

Domain entity in `internal/domain/farm/plot.go`. Represents planted crop plots with fields: CharacterID, PlotNPCID, CropNPCID, HarvestItemTemplateID, harvest count, and timestamps.

Repository interface in `internal/domain/farm/repository.go` defines: `FindByCharacter`, `FindByCharacterAndPlot`, `Upsert`, `Delete`.

Current status: Fully implemented — domain model, repository (Supabase persistence), application service (`internal/application/farm/service.go`), RTMP handlers (`internal/presentation/rtmp/handlers/farm/` and `handlers/npc/farm.go`), visual stage overlays, and migration (`20260403182718_add_character_farm_plots.sql`).

Farm-facing Vietnamese strings sent by the Go server should remain accented UTF-8, not ASCII transliteration. `internal/presentation/rtmp/handlers/npc/farm.go` sends menu text, notices, gather hints, and the planting guide directly to the Flash client, while `internal/application/farm/service.go` provides fallback crop and item names. AMF0 string transport is UTF-8, so only the displayed text should change; callback names and payload keys must stay unchanged.

Planting costs `25` vigor (see "Vigor" below; the 25 has no source in the client), says so with `onSystemSay` and refreshes the client with `onUPP{"vigor": ...}`.

Farm crop visuals have three server-driven checkpoints: initial `onNpcOn`, intermediate `onNpcReload` at `1/3` of total grow duration with `GrowingResCode`, and ripe `onNpcReload` at `ReadyAt` with `ReadyResCode`. The wither deadline remains `ReadyAt + 2/3 * growDuration`.

Farm tooltip timing semantics must match the Flash client: before ripening, return `state = 2` with countdown to `ReadyAt`; after ripening, return `state = 3` with countdown to `GetPlotWitherAt(plot)`. Otherwise the client will show `Cách thời gian héo úa: 0 giây` immediately on ripening.

Exported client data confirms that planting is part of the life-skill system: `SKILL_TYPE_PLANT = 15`, the stat key is `plantDex`, and `Trồng Trọt` skill templates carry `reqLevel`, `expSkill`, and `dexSkill` upgrade thresholds. The Go farm server now enforces these thresholds (see skill level enforcement below).

Farm planting is now limited to one active plot per character. Before opening a new planting flow or accepting a new plant action, the server checks for another active plot and sends `onSystemSay` in the format `Tại kênh X - vị trí Nông Trường Số Y [x,y], bạn có một vườn <crop>`, using the blocking plot's `TBL_NPC` map and coordinates.

Money tree planting continues to consume seed item template `2909`. If the character does not have that seed, the farm handler sends the exact requested `onNpcMsg`: `Ngươi không có Hạt Giống Cây Kim Tiền`.

Farm planting now enforces crop skill level by comparing the target crop `TBL_NPC.lv` against the character's derived `Trồng Trọt` level. The current level is inferred from `TBL_SKILL` type `15` by taking the highest entry whose `reqLevel` and `dexSkill` thresholds are satisfied by `Character.Level` and `Character.PlantDex`. If the requirement is not met, planting is rejected with `onSystemSay` `Cấp độ kỹ năng không đủ`.

## Farm Handler Package Structure

Farm system handlers split across two packages:

- `internal/presentation/rtmp/handlers/farm/` — dedicated farm domain handlers (`handler.go`, `helpers.go`, `visual.go`) for farm-specific RPCs and visual stage overlays
- `internal/presentation/rtmp/handlers/npc/farm.go` — NPC-triggered farm interactions (planting flow, crop menus, gather hints, blocking-plot notices)

Visual stage overlay system in `visual.go`:

- Initial plant: `onNpcOn` callback
- Growing stage: `onNpcReload` at 1/3 of total grow duration with `GrowingResCode`
- Ripe stage: `onNpcReload` at `ReadyAt` with `ReadyResCode`
- Wither deadline: `ReadyAt + 2/3 * growDuration`

Farm maps: 57 and 58. Plot locations from `TBL_NPC` (`pos_map_id`, `pos_x`, `pos_y`).

## Life Skill System (Trồng Trọt)

Life skill service in `internal/application/skill/` with constants `PlantSkillBookTemplateID = 2409` and `PlantSkillType = 15`.

### Skill Book Learning Flow

Client uses `useItem` with skill book item template 2409. Item handler checks `it.TemplateID == appskill.PlantSkillBookTemplateID`, calls `skillService.LearnPlantSkillByBook(ctx, charID)`. On success, consumes item and sends `SendLifeSkillLearnedUpdate()`. If player already has the skill (`ErrAlreadyExists`), silently succeeds.

### Skill Upgrade Flow

`skillLearnByClient` RPC in combat handler intercepts type 15 skills via `tryUpgradeLifeSkill()` in `internal/presentation/rtmp/handlers/combat/life_skill.go`. Calls `skillService.UpgradePlantSkill(ctx, charID, skillID)` which validates upgrade conditions from `TBL_SKILL`: `reqLevel`, `dexSkill` (PlantDex), `expSkill`, gold cost, and `costGuildContrib`. On success, sends `SendLifeSkillStateUpdate()`.

### PlantDex ↔ CharacterSkill.Exp Sync

`Character.PlantDex` is the authoritative mastery counter. It syncs into `player.character_skills.exp` at four points:

- `LearnPlantSkillByBook`: initial PlantDex copied to skill Exp
- `UpgradePlantSkill`: PlantDex synced after resource deduction
- `AddPlantMastery`: increases PlantDex by amount (e.g. +20 on harvest), then syncs
- `syncLifeSkillEntries`: called in `GetSkillsForCallback()` before sending to client

### SendLifeSkillStateUpdate Helper

`internal/presentation/rtmp/utils/life_skill_state.go` sends four callbacks:

1. `onSkillUpdate` — updated skill list with exp/level
2. `onMWeaponSkillUpdate` — weapon skill update (same payload, flag=true)
3. `onUpdateLifeDex` — `{prop: "plantDex", value: char.PlantDex}`
4. `onUPP` — unified property payload with `plantDex`, `money`, `guildContrib`, `donateContrib`

`SendLifeSkillLearnedUpdate()` wraps the above and additionally sends `onUpdateLearnedSkill` with skill template ID.

### Domain Model

`player.character_skills` table: `id`, `character_id`, `skill_id`, `level` (default 1), `exp` (synced with PlantDex), `slot_position`, `is_auto`, `cooldown_end`, `created_at`.

Domain entity `CharacterSkill` in `internal/domain/skill/skill.go` with `ToDTO()` producing camelCase aliases (`id`, `sid`, `skillId`).

## Gathering, fishing and the manor (25 Dec 2026)

Unit tested only, not tried in the game yet.

### Objects gathered with gloves (NPC type 24), `handlers/npc/product.go`

- The client calls `onProductReady` once. The server then sends `onProduct` after every wait (1 s pause of the panel + `pro_time` of the gloves) until the player stops, moves to another map or fights. A number is what is left (0 closes the panel), `f` is a failed try, `e*` codes end the loop.
- Gloves are equipment type 1200. Each try costs 30 MP and succeeds at `succ_rate`. Gloves, rods and the tool kit lose no durability: Phan decided on 2026-12-25 that equipment does not wear, although the original takes 0.1 per try.
- `num` is taken as the amount and `rf` as the seconds until it is back (`product_pool.go`, memory of one server only). `rf` -1 never runs out.
- Quest objects give the item their quest needs (`qid` + `TBL_QUEST_REQUIRE`), only while that quest is active, into the quest bag.

### Fishing and herbs, `handlers/npc/gathering.go`

- Item and skill point come after the wait. The pool or herb needs the life skill at its own level.
- Fishing needs a rod (equipment type 1201): its `pro_time` + 0.5 s is the wait, `succ_rate` the chance.

### Manor, `application/farm/magic_estate*.go`

- Experience stops at 60 / 240 / 640 / 1920 until the level is paid for.
- `actpoint` and `movePnt` are full again on a new day (Vietnam time), by `updated_at` of the manor row. Their maximums follow the level.
- Level 20 to act, only friends can be robbed, changes run one at a time per server process, money returns when saving fails.
- Minerals leave the manor store before they enter the bag and go back when there is no room (`handlers/farm/farm_bag.go`).
- Field harvest takes the crop first and puts it back when the bag is full. Short crops take 5 minutes.

### Vigor (sức lực), `domain/character/vigor.go`

- Its own number in `player.character_resources.vigor`, never the battle SP. Saved with the character by `player.save_character_vigor`, kept between 0 and `max_vigor` (100).
- Full again at the first login of a Vietnam day: `player.refill_character_vigor(id, day)`, which remembers the day in `vigor_day`. Playing past midnight without logging in again does not refill.
- Each glove try costs 1 (client text), answer `ea` when there is none. Fishing costs 1 and planting 25: old numbers without a source.
- Migration `*_character_vigor.sql` must be applied before the server that uses it. An older server runs fine with it applied, so going back needs no database change. To remove it as well: drop both functions, then the `vigor_day` column.

### Herb patches, `handlers/npc/herb_patches.go`

- The original data keeps herbs on map 200, which does not exist. The server moves herbs 1241-1247 at start to one of the two maps named in the skill text, beside a character or fish pool, and to another place once the patch (45 to 55 picks) is empty. One patch per level, in memory only; the database is not changed.
- Herbs 1248-1250, 1256, 1270 and 2526 have no map in the original and stay unplaced.
- The growth potion costs 5 gold (`growthPotionCost`), paid once per crop, returned if the crop cannot be saved.

### Found by the bot test of 2026-12-25

- Planting never worked on this database: `player.upsert_character_farm_plot` returned `id, created_at, updated_at`, which clash with its own output columns. Corrected in migration `20261225070500_fix_ambiguous_function_columns.sql`. In a plpgsql function with `returns table`, always write the table name before a column.
- `player.upsert_guild_warehouse_material` has the same fault, so no material can be stored for a guild. Phan closed the feature on 2026-12-25 (`materialContribOpen` in `handlers/guild/contrib_material.go`), and the function is not corrected yet. To open it again, change its first statement to the one below, then try it in the game:

```sql
UPDATE player.guild_warehouse AS w
SET stack_count = w.stack_count + p_count
WHERE w.guild_id = p_guild_id AND w.template_id = p_template_id
RETURNING w.id, w.slot_index, w.stack_count
INTO v_id, v_slot_index, v_stack;
```

- A plot that cannot be saved is now logged, and a money tree gives its seed back.
- Fishing pools and gathering spots answer only on their own map (`onMapOf`).
- A rod and gloves share one wearing place, so only one of them can be worn.

### Web client, 2026-12-29

- `client-web` now has fishing, herbs, gloves and planting; see "Câu cá, hái thuốc, đào bằng găng, trồng trọt" in `client-web.md`. Tried in the game on 2026-12-29: fishing (a fish in the bag, the bar goes away) and opening the manor. The rest was tried the same day with one bot (`cmd/materialbot`, level 60): a kit bought in the shop, ore and cloth dug (also by a click in the browser), the kit taken off midway (`eg`), herbs and fishing with the kit, fishing stopped, a crop planted, boosted and harvested at once, a manor harvest (70 level 1, 24 level 2, 6 level 3) taken to the bag. Saving on `/dashboard/gathering` was only tried in the database.
- `getFriendFarm` sends `st: true` when a friend has a mineral that can be taken (`HasMineralToTake`), so the hand sign shows and these friends come first. Needs a server build.

### Material levels, ore on the maps and tool kits, 2026-12-29

- **Ore on the maps**: 36 spots on 19 maps (56 with those of map 200, which does not exist) are NPC of type 4 whose `sub_type` is the item they give (7, 18, 21 to 28). The travelling merchants share type 4 with `sub_type` -1. `handlers/npc/product_ore.go` works them like type 24, with gloves or a kit. Before, a click did nothing. Stock and refill time come from `num` and `rf`. One vigor a try, two for the rare ones (21, 23, 24, 26, 28), as the help text of the panel says. The pieces are not bound, like those of the manor.
- **Levels**: every piece from an ore spot or a manor harvest draws its own level 1 to 6 (`domain/farm/harvest_levels.go`), colour code = level minus one. Odds 70 / 20 / 7 / 2.5 / 0.45 / 0.05 %, chosen by us with Phan's leave; the original always gave level 1. They are weights of 10,000 in `public.game_tuning.manor_level_weights` and count at once after a change. Minerals taken from a friend are still level 1.
- Taking from the manor store keeps the level; before, it was lost.
- **Bộ Đồ Nghề Chuyên Dụng**: equipment 2501 to 2504, type 1202, for fishing, herbs and digging, worn at the place of gloves. Level 50/60/80/100, 25/20/15/10 seconds, 70/70/80/90 %, 55,000/60,000/70,000/80,000 silver in shop 32 (slots 1000001 to 1000004). Not in the original. The rows are in the seeds; `client-web/tools/pack/names.ts` (`ADDED`) takes them from there.
- `productInit` sends `tools: {id: [seconds, level]}`, so the bar of the web client follows the admin page. Shop price and level in the tips come from the packed data and need `node tools/pack/run.mjs shops` and `icons`, after the seeds are changed too.
- Admin page `/dashboard/gathering`: odds and kits, with reason, history and undo through `save_game_data` (subject `gathering`, record 1; functions `gathering_state`, `gathering_state_fits`, `write_gathering`).
