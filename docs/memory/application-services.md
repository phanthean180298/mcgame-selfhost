# Application Layer Services

Full list of application-layer services in `internal/application/`:

| Service | File | Key Responsibilities |
| --- | --- | --- |
| auth | service.go | Authentication, account validation |
| battle | service.go | Battle lifecycle, timeout tickers, cleanup |
| center | service.go | Center/hub coordination |
| character | service.go | Character CRUD, leveling, stat refresh |
| combat | service.go | Combat encounter creation, turn processing |
| farm | service.go | Farm plot lifecycle, vigor cost, crop name resolution, skill level inference |
| group | service.go | Party creation, invite, join/leave |
| guild | service.go | Guild management |
| item | service.go, appearance.go, display_contract.go, element.go, maker.go | Full item/equipment lifecycle, appearance, display DTO normalization |
| lineserver | service.go | Line server registration, heartbeat |
| pet | service.go | Pet management, element normalization |
| petarena | service.go | Pet arena battles |
| pk | service.go | PK match management |
| quest | service.go | Quest lifecycle, objectives, rewards |
| scene | service.go | Scene/map management |
| shop | service.go, types.go | Shop purchase flow, type definitions |
| skill | service.go, life_skill.go | Skill management, life-skill learn/upgrade/mastery (Trồng Trọt type 15), PlantDex sync |
| social | service.go | Relationships, teacher-student |
| title | service.go | Title listing, activation |

Domain layer (`internal/domain/`) contains 18 entity packages: auth, character, combat (8 files), creature (6 types), element, farm, group, guild, item, lineserver, npc, pet, petarena, pk, quest, sceneitem, skill, social, title.

## Map gates (2026-12-25)

- A gate is a row of `data_tbl_sceneitem_instance` with tid 38. `from` is the id of its partner gate; the player lands at the partner's place plus 100, 100. The original client data has no `from`, so every link is this project's own.
- 59 of the 147 gates have no `from`. Nine of them are on normal maps and get their landing from `internal/application/scene/gate_targets.go`: 757, 762, 768, 1455, 1456, 2018, 2020, 3471, 3472. No database change.
- **Inferred from names only:** the pairs 762 and 768, 3471 and 3472, 1455 and 1456. Whether the original asked for a level or a quest at these gates is unknown.
- 757 is the way out of Vân Đài. The way in is NPC 1287 on map 1, at the old place of gate 731.
- The landings were checked against the ground mask of the original maps (`MAP_HIT_NEW.swf`): walkable and joined to the safe point.
- The other 50: 731 and 811 are on maps that do not exist; the rest belong to dungeons that nothing leads into yet (floors 500 to 504 and 600 to 604, 50, 523, 526, 528, 2001, 2002, 140104).
