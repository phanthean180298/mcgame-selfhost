# Guild System

## Domain layout

- `internal/domain/guild/guild.go` — `Guild`, `GuildMember`, constants; `ToDTO()` emits 18-key live wire shape.
- `internal/domain/guild/extras.go` — `GuildApplication`, `GuildWarehouseSlot`.
- `internal/application/guild/service.go` — `Repository` interface + `Service` struct.
- `internal/application/guild/service_extra.go` — enrichment helpers, `GetGuildByMemberForClient`, `GetGuildSkillData`, `enrichGuild`, etc.
- `internal/infrastructure/persistence/postgres/guild_repository_extra.go` — repo impl; `GetGuildSkillLevels` does a direct query (no PG function needed — simple two-column SELECT).

## DB schema

- `player.guilds` — columns: `id, name, leader_id, level, experience, population, max_population, icon, funds, contribution_total, announcement, description, join_level_req, join_approval_required, activity_points, last_activity_reset, created_at, updated_at`. Note: no `icon_code`, `daily_produce`, `money_limit`, `total_exp` columns — these are stubs emitted as defaults in `ToDTO()`.
- `player.guild_skills` — `(id, guild_id, skill_id, level)`, UNIQUE on `(guild_id, skill_id)`. Levels are raised by `developSkill` since 29 Dec 2026, see the land of a guild below.

## Wire shape (18-key guild object, M5 parity)

`ToDTO()` emits:
- `id`, `name`, `cid`, `ln` (leader id), `level`, `exp`, `money`, `guildInfo`, `bagSlotNum`, `memLimit`, `memberNumber`, `announcement`, `joinLevelReq`, `members` — from real DB data.
- `iconCode: null` — stub; DB has only `icon` column; live capture shows `null`.
- `dailyProduce: "0"`, `daliyCost: "0"` (sic — live protocol misspelling), `moneyLimit: "0"`, `timeStamp: null`, `totalExp: g.Experience` — stubs/defaults (no backing columns).
- `time` — formatted from `g.CreatedAt` as `"2006-01-02 15:04:05"` or `nil` if zero.
- `skillData` — JSON string `{skillId: level}` from `SkillLevels map[int]int`; `"{}"` when no skills.

## skillData flow

`enrichGuild` calls `GetGuildSkillLevels` (returns `map[int]int` of skill_id→level from `guild_skills`), stores in `Guild.SkillLevels`. `buildSkillDataJSON()` serializes to JSON string. The existing `GetGuildSkillData` and `SkillDevData` are retained for backward compat with non-login guild handlers.

## Open questions (M5)

- `iconCode` has no backing DB column. Live shows `null`. When guild emblem feature lands, add `icon_code` column via Supabase CLI + `db diff` and wire it.
- `daliyCost` / `dailyProduce` / `moneyLimit` / `timeStamp` / `totalExp` as separate columns — not yet in schema. Emit defaults for now.

## The land of a guild (29 Dec 2026)

**Server.** `application/guild/service_land.go`, `service_store.go`, `domain/guild/land.go`, `handlers/guild/land.go`, `construction.go`, `store.go`; functions and the table `player.guild_buildings` in migration `20261229113952_guild_land.sql`.

- Map 49 has 11 places. A person stands at each (`data_tbl_npc.qid` = number of the place) and carries the menu; a building itself cannot be pressed. The land is reached through npc 949.
- `createGuildBuildings` answers `onCreateGuildBuildings` with empty places (`layer` "0", template 1) and buildings (`layer` "1", `extendId` = place, `buildState` = what is being built, template 10 = new building in work). `setBuildNpcState` gives the person the sign "Đang thi công".
- Steps: `constructBuild(id, template, 2 new | 1 next level, 49)`, then `finishCreate` or `finishUpgrade` pays money, experience and materials, `resetConstruction` gives up. Only the leader builds and opens skills. Costs come from `data_tbl_building` (order: money, experience, plain, rare, special). The upkeep in the data is 0.
- `developSkill({gid, sid})` opens the next level of a skill for the whole guild. Skills are those with `use_env` 4, 13 families.
- Store: slots 501 to 620, thirty on a page, pages by the level of the store. `moveGuildItem` needs the right "Kho", `dropGuildItem` is for the leader. Materials 2026 plain, 2027 rare, 2039 special.
- Most members: hall plus houses. A new guild has 20.
- Income of the guild quest (own numbers, no source): round r gives 320r experience, 200r money, 50r contribution (`application/quest/guild_income.go`).
- Materials: `contribMaterial` works but is closed by the row `feature_guild_material_enabled` of `public.game_tuning` (absent = closed). Phan closed it on 25 Dec 2026.
- Tests on a real database: `TestGuildLand_*`.

**Client.** `game/guildLand.ts` (places, costs, news), `game/guildStore.ts`, `ui/guildBuildWindows.ts` (build, progress, facts; `showGuildLand` wires all), `ui/guildSkillWindow.ts`, `ui/guildStoreWindow.ts`, page "Vật liệu" in `ui/guildDonate.ts`. Buildings are `Someone` with `still` and ids `site<place>` in the scene: no shadow, pale green name, never pressed. Data: `node tools/pack/run.mjs events` writes `guildLand.json`.

- The window for skills is named "Kỹ năng bang"; the original wrongly says "Quyên góp bang".
- "Quyên góp" is offered by the store building, not by a button in the guild window.
- Not tried on the running server yet.
