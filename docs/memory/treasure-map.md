# Treasure maps (Bản Đồ Kho Báu)

- 41 (level 40) and 42 (level 50) are unidentified. Using one gives 3388 or 3389, with the same lock.
- An identified map is opened on the spot: Phan's decision of 2026-12-25. In the original the player travels to the place and digs.
- The prizes are original: NPC 138 "Vị Trí Kho Báu" names the drop table `5-2`, 55 rows in `data.data_tbl_plan`. The shares are weights, one row per draw. Rows of retired items (`internal/domain/item/retired.go`) are left out and their share goes to the rest. Change prizes in that table and its seed.
- Ours, no source: one draw for 3388, three for 3389 (`treasureMaps`), and news to everybody for rows with a rate of 0.001 or less. The words of the news are the original `CALLBACK_S[94]`.
- Phan approved the prizes on 2026-12-25, so `treasureOpen` in `internal/application/item/effect_treasure_map.go` is true. Set it to false to close the maps: an identified map is then refused and stays in the bag.
- As many free bag places and pet places as there are draws are asked for before the draw. Otherwise a refusal would tell what the map holds.
- A locked map gives locked prizes; otherwise column `b` decides.
- Client: `client-web/src/game/treasure.ts`, `src/ui/treasurePanel.ts`. The prizes are found by comparing the bag and the pets before and after, so there is no call of its own.
- Not there: the achievements 5064 and 5065 (5 and 50 maps of the higher kind). The server counts no achievements yet. The ranking "Tầm bảo" belongs to the event Ảo Cảnh Tầm Bảo, not to these maps.
- Maps come from shops 91, 92, 101, 105, 108, some quests, and the monsters 775 and 151. In shops 3 and 25 the number 41 and 42 is equipment (type 19), not a map.
- 313 "Bản Đồ Kho Báu Siêu Cấp" cannot be used: the server answers "Vật phẩm này chưa dùng được." Our copy of the original names no prize table for it. It waits for a decision of the owner on its prizes (29 Dec 2026).
- Tried in the web client on 29 Dec 2026 with free bag places: 41, 3388 and 3389 open and give prizes.
- Several maps at once (29 Dec 2026): `openBags` identifies and opens in one step, so no free place is needed for identified maps. The room for the prizes is asked for before each map. See "Mở nhiều hộp" in client-web.md.
