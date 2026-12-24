# Hệ thống sức mạnh người và pet: bàn giao

Written 24 Dec 2026, about 22:40, by the thread "Chạy demo H5 với hình gốc". Only reading and setup are done: no feature has been checked against the original yet, no character has been made and no fight has been run.

## What Phan asked (24 Dec, 22:34-22:37)

- Test characters at the peak of the game, with stats that come from the real features: orange "Trác Việt" gear, sublimation, stars, Mật Bảo, Chiến Hồn, Tinh Cung, Ma Tâm, Lò Luyện and the rest. Then the big bosses at their right strength: Mehdi, Rada, Hành Lang floor 11.
- Pets too: peak stats and all the strong skills, among them Phong Thần Bạo Nộ, Phóng Thích Năng Lượng, Cổ Long, Thụ Bì.
- Then wider: try every feature that raises the strength of a character or a pet, and check them all.
- If this session is not enough, the next one goes on.

Plan already shown to Phan: 3 new accounts at level 160 with 3 different classes, about 12 fights (each alone against each boss, then the three together), bosses not weakened, stop early when the result is clear. Report: stats, win or loss, rounds, pets with their skills, and for each feature whether it is right, wrong or has no original data.

## State left behind

- Backup before the work: `docker/backups/mcgame_20261224_223527.dump`.
- Accounts `peak1`, `peak2`, `peak3` in `public.accounts`, with the same test password as `admin1`. They have no characters.
- `cmd/peakchar/world.go`, not committed: joins the stat services without the network. It has no `main` function yet, so it does not build into a program. Services still to add, as in `cmd/gameserver/main.go`: buffs (320), titles, dress (577), monster heart (786), guild skills (628), war sprite start state (793).
- Repositories in that file go to the database directly, past the server's cache: use it only for characters that are not signed in.
- The main server was not rebuilt or restarted for this. No server code was changed for this.
- `make game backup` failed with the usual Docker settings and worked with a `DOCKER_CONFIG` folder whose `config.json` has `cliPluginsExtraDirs: ["/opt/homebrew/lib/docker/cli-plugins"]`.

## Where character strength comes from

- Total: `internal/application/item/equip_stats.go:26` (`AggregateEquipmentStats`): gear, gems, sublimation, sets, maker set, spirit, then the providers. In a fight: `internal/application/combat/encounter.go:466`.
- Features: `internal/application/statfeature/character.go:20`: awakening, soul, mount, fairy, magic array, practice (`pra_buff`), stars, explorer medal, war sprite, medal, heiyaoshi, daily VIP buff, magic crystal, Mật Bảo (`mystery_treasure`), pet contract, imprint book. Stone seals come from `EquippedBonuses` (`stoneseal_bonus.go`).
- Other providers in `cmd/gameserver/main.go`: buffs, dress, deco runes, monster heart.
- States are JSON in `player.character_stat_features(character_id, feature_key, state)`; keys in `internal/domain/statfeature/statfeature.go:15`. Awakening and soul levels are in `player.character_progression`.

| Key | Shape as the stat code reads it |
|---|---|
| `war_sprite` | `{wObj:{1..8:id}, bObj:{1..8:id}}` |
| `stars` | `{"1".."12":{level, addition}}` |
| `magic_array` | `{starsNow:{type:level}}` |
| `medal` | `{bag:{"2001".."2005":{t:id}}, charBuff:{t:id}}`; pet: `1001`-`1005`, `petBuff` |
| `mount` | `{lv, upLv, extraDresses:{id:expiry}}` |
| `mystery_treasure` | `{mysBook:{book:{place:id}}}` |
| `magic_crystal` | entries with `index, lv, l, s` that must be active, see `magic_crystal.go` |
| `heiyaoshi` | `{Buff:{prop:value}}` |
| `explorer_medal` | `{info:"a\|b\|c"}`, read by `parseExplorerMedalID` |

Caps in the code or rows in the tables, not compared with the client: practice 30, magic crystal 16 places at level 9, stone seals 12 x 10 at level 5, sublimation 50, fairy 20 (skill 3), gear stars 8 (from `handlers/item/star.go`); awakening 77 rows, soul 100, explorer medal 100.

## Gear

- Quality 25 is orange Trác Việt (colour 5, prefix 5): `internal/domain/item/display.go:68-112`.
- Through the item service: `AddItem`, `UpdateCraftedEquipmentQuality(id, 25)` (random rolls and holes), `UpdateEquipmentStarLevel(id, 8)`, `EquipItem(ctx, char, id, -1)`. Sublimation is `Properties["flag"]` = `Sublimation{Level, Element}.Flag()` in `item/sublimation.go`.
- Classes: 1 Chiến Binh, 2 Nhạc Công, 3 Danh Y, 4 Xạ Thủ, 5 Thợ Săn, 6 Hiệp Sĩ.
- Class 1, level 155-160, template (position): 2098 (1), 2101 (2), 2142 (3), 2099 (4), 2100 (5), 2138 or 2140 (6), 2148 (7), 2134 or 2136 (8), 2135 or 2137 (9), 2103 (10), 2139 or 2141 (11), 2102 (12). Other classes: `data.data_tbl_equipt_template` with `req_class like '%|N|%'`.
- Pet gear, level 160, suit 179: 2166, 2168, 2167, 2171, 2169, 2170 (positions 50-55), and talismans at 56 and 57.

## Pets

- Totals: `internal/application/pet/service.go:493-525`: pet gear, learned skills, pet soul, handbook, talent, real soul, medal, practice, deco runes. Stones: `docs/memory/pet-stones-talents.md`. Contract, handbook and evolution: `statfeature/pet_growth.go`.
- Skills, highest rank found: Phong Thần Bạo Nộ 2613, Phóng Thích Năng Lượng 3217, Cổ Long Chi Hồn Siêu Cấp 5538, Thụ Bì Ngoại Sáo Siêu Cấp 5529.
- `docs/memory/pet-system.md:181` gives skill places 1 to 15, but `internal/domain/pet/pet.go:840` has `MaxPetSkillSlots = 4` in `Pet.LearnSkill`. My search found no caller of that method outside tests; the book path is separate.
- Passives already done, and those closed for lack of data: `docs/memory/pet-system.md:261`.

## Bosses

- Mehdi: NPC 1747, level 150 (creatures 1193, 1194; 1303 and 1304 belong to Kiếp Nạn Vô Ưu, 2012 to Sổ Tay Ma Thú).
- Rada: NPC 2467, level 160 (creature 2196). Both have a second NPC of type 19: 2275 and 2468.
- Hành Lang floor 11: boss 2192 with 2193, 2194, 2195 in `internal/application/corridor/corridor.go:59`. Which monster stands on which floor is an estimate, see `docs/memory/night-2026-12-24-estimates.md`.
- A stat test for Mehdi and Rada is in `internal/application/combat/service_test.go:1584`.
