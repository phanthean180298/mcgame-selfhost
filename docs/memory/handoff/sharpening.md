# Handoff: sharpened pictures, and four event windows (25 Dec 2026, 21:08)

From the thread "làm nét assets". Part 1 goes on in "Chỉnh sửa hình ảnh game", part 2 in "Hoàn thiện game và đẩy lên git".
No picture batch is running. Nothing of this thread is uncommitted; all other changes in the folder belong to other threads.

# Part 1: pictures
Work folder `~/Documents/mcgame-art/lam-net-toan-bo/` (README.md there tells the method). Client pictures: `~/Library/Caches/mcgame-client-web/public/art`; a reload of 5191 shows them.

## Done and in the client
- Icons (approved by Phan), 17 player figures at 1.5x (PC_* sheets 20,322 KB before, 22,524 KB after), all 34 packed skill effects at 2x (4,245 KB before, 8,617 KB after), phone copies.
- Packed files from before: `sheet-goc-truoc-khi-thay/` (players, effects, small.json, and already the 71 divine pets).

## Half done: divine pets
Request, passed on by the coordinator on the evening of 25 Dec: "thread làm nét ngoài nhân vật ra làm nét thêm cả các pet thần thú". Show Phan pictures before and after.
- `node than-thu.mjs` made the list `can/than-thu.json`: 71 figures (classIds 10 in TBL_CREATURE, without the guards 1327-1362, 1482, 2078-2113 and without id 9, smallest first).
- 5 of 71 are sharpened (`xong/thanthu-000` to `004`, each with a file `XONG`); `005` was stopped in the middle and starts again by itself. None is packed, none is in the client.
- Go on, in the work folder:
  1. `./chay.sh thanthu` (background; resumable; low priority; waits when the load is above 25, stops below 15 GB of free disk). Stop: `touch DUNG`, and remove that file before the next start.
  2. `node giao-sheet.mjs thanthu` writes frames to `../giao/sheets/creature/` at 1.5x, at most 6 million dots a figure. This branch of the script is new and has only passed a syntax check.
  3. `node rut-giao.mjs` withdraws names that were redrawn. Always before packing.
  4. `./thay.sh <codes>` with the codes in `can/than-thu.json`, then in `client-web`: `nice -n 15 node tools/pack/run.mjs small`.
  5. `node xem-sheet.mjs <out> <name...>` compares old (left) and new (right). `gui-nguoi.mjs` is the model for the sample picture for Phan.
- The big ones are 100052, 100054, 100056, 100058 and 100060 (1.3 to 2.4 MB packed before). Compare sizes after packing.

## Left
- Heavy effects, new/old KB: 102030 846/418, 102034 688/246, 000464 662/322, 000465 634/322, 102024 625/259, 000463 558/325, 000446 452/135, 102041 384/134, 000457 322/94, 010015 251/89. Idea: deliver these at 1.5x (the zoom stands in `give()` of `giao-sheet.mjs`). The coordinator asked for the sizes; the totals above were not sent yet.
- The effects were compared as sheets, not yet seen in a running fight.

## Limits that were set
- Phan: maps, NPCs and monsters are not sharpened, they are redrawn ("map và npc, quái cứ để chỗ kia làm"). A map may not be heavier than its original.
- Coordinator: do not change which animation belongs to which skill; one heavy job at a time.
- Never overwrite `frontend/s/res`. Work files stay out of the project folder and git.

## Traps
- Redrawn pictures win over sharpened ones. Twelve redrawn portraits were once overwritten by icons; every pack run now ends with the redrawn step.
- The packer's browser dies with many large sources: `thay.sh` packs three codes a time and tries failures once more.
- ITEM_NORMAL_170042 has two different pictures (.png and .jpg) under one name, so it stays original. ITEM_NORMAL_600083, 600084, 600085, 600103, EQUIP_NORMAL_600105 and picture 4130220003801 are error pages in the original files.

# Part 2: event windows
## Done
Bảng khắc (82), `5035b42f`, built. Seen with sample data on desktop and phone, not tried against the real server. It is the pattern for the next ones: `src/ui/imprintPanel.ts`, `src/game/imprint.ts`, `tools/pack/imprint.ts`, `tests/imprint.test.ts`.

## Half done: C.hồn (61, `WarSpritePanel`)
Measured and read, no code written. Server: `docs/memory/warsprite.md`.
- Original pictures and places: `~/Library/Caches/mcgame-client-web/original/WarSpritePanel/`. Print the places with `python3 ~/Documents/mcgame-art/lam-net-toan-bo/do-chien-hon/lay.py <layout.json>`; the logic of the original is in `war.txt` beside it.
- Calls: `getSpWarData` gives {wObj, bObj} (place 1 to 8 to row id); `addWarSprite(i)`, `addWarSpriteGold(i)`, `addBattleSprite(i)`, `addBattleSpriteGold(i)`; `getWSPBuffList` gives the totals by property; news `updateWSPPanel` has the shape of the first answer. Refusals come as `onSystemSay`. Stones owned are `warSprite` and `battleSprite` of the character, kept fresh by `onUPP`.
- Table `TBL_WAR_SPRITE`: 176 rows, kind 1 and 2, eight sprites, levels 0 to 10, `nextId`, `costNum`, `costGold`, `pT1..8`/`pN1..8`.
- Six properties are shown: 5 and 7 are skipped, they repeat 4 and 6. Page 1: 1, 4, 6, 11 as they are; 13, 14, 31, 61 divided by 10000; 59, 60, 62, 63 divided by 100 with %. Page 2: every number divided by 100 with %. Totals: as page 1, but rounded down. Without a next row: "Đã Max Cấp".
- The original asks the same question (`WAR_SPRITE[25]`) for gold on both pages, though `WAR_SPRITE[26]` is the one for "tiến hóa".
- Pictures, all present, 4130220000xxx: back 673, arrow 692, sprites 674-679, 693, 694, names 874-879, 893, 894, small 774-779, 793, 794, properties 1:680 4:681 6:682 11:683 13:684 14:690 31:685 61:691 59:688 60:689 62:686 63:687. The two page arrows (`WspPageSelLeft/Right`) were not found by name in the program; they can be seen in `1.png`. Stars: `src/ui/original/star.webp`, `stardark.webp`.
- Plan for the phone, 350x625: page 1 with the sprite above, six properties in two columns, totals below; page 2 with the sprites as 4 by 2 instead of a list.

## Left
- Hắc diệu (57, `HeiYaoShiPanel`): the `.as` file is an empty stub, so use `docs/memory/heiyaoshi.md`, `internal/application/heiyaoshi`, `CallBack.as` and the look tool.
- H.chương (72, `ExplorerMedalPanel`): not started. The committed medal window (`0ea87ea9`) is Ấn chương (26), another window. See `docs/memory/medals-seals.md`.
- Lò luyện (51, `MysteryFurnace`): not started.
- Order from the coordinator for each: measure with `cd client-web && node tools/original/look.mjs <PanelName>`, everything exactly there, only frame B and the font new, buttons on the real calls, one line in `src/ui/eventWindows.ts`, one commit with only your own lines, then `make client-build`, and the row in `client-web.md`. Tell the coordinator when a server call is missing.

## Tools
Kept in `~/Documents/mcgame-art/lam-net-toan-bo/do-chien-hon/`:
- `own.py <message> <spec.json>`, from the root of the repo: commits whole new files and only the own replacements of shared files, safe while other threads commit. Spec: `{"whole":[paths],"edits":{path:[[old,new]]}}`.
- `look.mjs <script.js> <out>`: pictures of a window with sample data at 1440x900 and 375x812; needs a vite dev server (`PORT`, default 5297, which is not running now). `imp.js` is a sample script.
