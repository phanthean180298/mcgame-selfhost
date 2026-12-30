# When event people stand on their maps

Since 2026-12-30. Phan asked for a settings table and for the people of the events to appear only at, or shortly before, their event.

- Rules: `internal/domain/npcplan` (first rows in the code), table `public.npc_schedule` (replaces them live through `config_change`), admin page **Sự kiện, NPC sự kiện** (`/dashboard/npcs`, operator can save). `supabase/seeds/npc_schedule.sql` equals the code; `plan_test.go` compares them.
- Modes: `event` (lead minutes before, stay minutes after, never past midnight of the day of the session), `hours` (daily, may cross midnight), `week` (since 30 Dec, Phan: up to 21 slots, each with its weekdays, start and length; a slot past midnight belongs to the day it opens on), `dates` (both days included), `always`, `off`, `data` (the field `at` of the NPC). `is_random` gives another spot of `pl_battle` at each appearance, the same on all channels. `spots` (chosen on a board of the map on the admin page, or typed) go before it: one place is fixed, several take turns. A changed place counts at once. The map itself cannot be changed.
- `NpcTemplate.IsActiveAt` asks the plan first; `NpcTemplate.Spot` gives the place. `StartTimedNPCs` checks every 5 s and tells players on the map. A person hidden by a plan refuses clicks and shops (`npcplan.Hidden`); a person hidden only by `at` does not.
- **Deploying:** apply the migration `20261230100000_npc_schedule`, then run the seed by hand. `20261230130000_npc_week_places` adds slots and places; apply it before the new server and dashboard start, the old server runs with it, the old page cannot save. Without the table the server refuses to start; without the seed the page shows "Theo dữ liệu gốc" while the game follows the code.

| NPC | First setting |
| --- | --- |
| 41 to 46 Thương Nhân Đạo Cụ | 8-10, 10-14, 14-18, 18-22, 22-24, 0-8 h, random place. Opening hours, maps and stones from hly.com/zixun/z-24869.html; the ends are our choice. The original had one per line, here all channels |
| 62 to 83, 85 to 87 Thương Nhân Thần Bí | off until the event has its prizes |
| 928, 1124, 1727 | off, their events do not exist here |
| 61, 938, 1776, 1799 | 30 min before Mật Đạo, Boss Thế Giới, Chu Ma Điện, Võ Đài, until the end |
| 2071 Ảo Cảnh, 2525 Ác Linh | 30 min before, until midnight (prizes and quests are handed in there) |
| 1572 | event `fishing`, not built, so hidden |

## Thương Nhân Thần Bí (FestalSearching)

- Source: the official page mc.lezi.com/info.php?id=1764 (2009): all day, field maps, random places, only the first finder gets something, then the merchant vanishes and comes out elsewhere.
- `internal/application/merchants` keeps some of the 23 merchants out and waits after each find. `handlers/merchant` holds the talk and the prizes. Everything is locked. Gold, prize and ledger are one transaction (`player.find_merchant`, with the pet in it): when it fails nothing changed and the merchant stays. Every appearance has one reference in `player.merchant_finds`, so it pays once.
- **All numbers are reward tables** (`handlers/merchant/prizes.go`, `rewardbook`), edited on `/dashboard/gifts` under "Sự kiện" and used at once, without a restart: `merchant_rules` (pet 200 gold, book 80, 5 out, 30 min, 10 % for an extra book), `merchant_items` (greet 1385, book 1370), `merchant_books` (the 11 intermediate books 1386 to 1396; buying a book gives the elementary one and by that 10 % one of these too, Phan, 30 Dec), `merchant_rob` (19 items, and the 8 stones against bad states at 30 % of their weight), `merchant_pets`, `merchant_colours` (green 76.8, blue 20, purple 3, orange 0.2 %), `merchant_growth` (1.3 / 1.5 / 1.9 / 2.5). Hours and on/off stay on `/dashboard/npcs`.
- Pets (Phan, 30 Dec): 24 of the gold shop, without Shiba, Jery, the four Tứ Linh (Lôi Lân Ảnh, Bạch Hổ Cuồng Nộ, Huyền Minh Linh Vũ, Kim Tước), Hổ Bì Dương, Nấm Điện. Long Tiểu Thanh (2277) is not a Tứ Linh and is in since 17:16. The six of 1,788 gold have half the weight (2.38 % each, the others 4.76 %).
- The choice carries the price the player saw; a price changed since then sells nothing and asks to talk again. A pet table without rows sells nothing.
- Rarer stones against bad states: confirmed by Phan, 30 Dec (30 % of the weight of an ordinary thing).
- **Hours, number, time to wait, time to stay and places are Phan's to set** on `/dashboard/npcs`, card "Thương Nhân Thần Bí" (30 Dec). The card edits three numbers of `merchant_rules` (`at_once` 5, `wait` 30, `stay` 0 = until found) and opens the week form for all 23, filled with 19:00 to 23:00 every day. They stay off until somebody saves it there. 82 and 83 stand on maps of their own and stay out.
- After a restart five new ones come out at once. Quest 1863 (hand in 1385 at 411, five a day) has no reward in the data; Phan approved 100,000 silver each (30 Dec). The server counts it (`application/quest/hand_in.go`, kind `quest_1863` of the daily counts) and `player.hand_in_for_silver` writes chest, silver and count in one transaction; `lm` of every other quest is still not read, those stay at once a day. A database that has its seeds needs `docs/database/live-data/2026-12-30_supply_chest_quest.sql` once, then a server restart and a client pack.

Side effect: the quests of 928, 1124, 1572, 1727 cannot be taken or handed in now, those of 61 only from 20:30 to 22:00, those of 2525 only on Saturday evening.

Not tried in the game or behind the sign-in of the page: tested with a false clock, and the SQL on an empty local Postgres.
