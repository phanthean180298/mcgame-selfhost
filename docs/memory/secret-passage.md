# Mật Đạo Phản Kích Chiến (the original event)

30 December 2026, in code, not yet tried in the game. Not to be mixed up with Mật Đạo Tranh Đấu, a new design (`docs/plans/2026-12-29_01_MAT_DAO_TRANH_DAU.html`).

## From the original

- Every day at 21:00, by the guard NPC 61 in Lê Dương Bắc (client text GAMEPREDEF_S 347). Before that hour only with the book (quiz question 4365).
- Quest 1850 of NPC 277 in Đông Huyền Thành, level 30 to 160, once a day: 100 each of the creatures 448 to 451. Prize: one Đông Huyền Lệnh Kỳ (Lục), 1331. The data has no other prize.
- Floors 140106, 140105, 140104 with experience x2, x2 and x2.5 of the map row. Monsters level 38 on the first two, level 80 on the third.
- Book 128 and 2137: double click, not in a group, not in a fight. NPC 300 leads out for 1000.
- Phản Quân Đại Tướng (NPC 110 to 112, event `PipRatter`) is another event.

## Chosen

- It closes at 22:00 (no end in the data). Hours can be changed on the page of events.
- Book 128 lasts one hour (gift bag 5887 calls it "1 Giờ"), 2137 four hours by its name. A second book adds to the first.
- Whoever is inside without the hour or a book goes back to the guard, checked every 20 seconds, after a fight if there is one.
- Words of the menus of NPC 61 and 1119.

## Code

`handlers/activity/secret_passage.go`, menus in `handlers/npc/team_events.go`, gates 1477, 1478, 1947 in `scene/gate_targets.go`, experience of the map in `combat/map_monster.go` (applies to every map whose row says more than 1; only the maps of Mật Đạo have monsters of their own among them), books through `item/effect_scroll.go`.
