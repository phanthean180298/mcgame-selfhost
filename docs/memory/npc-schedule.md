# When event people stand on their maps

Since 2026-12-30. Phan asked for a settings table and for the people of the events to appear only at, or shortly before, their event.

- Rules: `internal/domain/npcplan` (first rows in the code), table `public.npc_schedule` (replaces them live through `config_change`), admin page **Sự kiện, NPC sự kiện** (`/dashboard/npcs`, operator can save). `supabase/seeds/npc_schedule.sql` equals the code; `plan_test.go` compares them.
- Modes: `event` (lead minutes before, stay minutes after, never past midnight of the day of the session), `hours` (daily, may cross midnight), `dates` (both days included), `always`, `off`, `data` (the field `at` of the NPC). `is_random` gives another spot of `pl_battle` at each appearance, the same on all channels.
- `NpcTemplate.IsActiveAt` asks the plan first; `NpcTemplate.Spot` gives the place. `StartTimedNPCs` checks every 5 s and tells players on the map. A person hidden by a plan refuses clicks and shops (`npcplan.Hidden`); a person hidden only by `at` does not.
- **Deploying:** apply the migration `20261230100000_npc_schedule`, then run the seed by hand. Without the table the server refuses to start; without the seed the page shows "Theo dữ liệu gốc" while the game follows the code.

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
- `internal/application/merchants` keeps 5 of the 23 merchants out and waits 30 min after each find (both numbers are ours). `handlers/merchant` holds the talk and the prizes: greet = 1385, rob = one item of the gold shop (10 to 30 gold), 200 gold = one of 26 pets of the gold shop (Phan, 30 Dec: price ten times the original, without Shiba, Jery and Tứ Linh, purple 3 %, orange 0.2 %; blue 20 %, green the rest; growth 1.3 / 1.5 / 1.9 / 2.5), 80 gold = 1370. Everything is locked. A failed prize gives the gold back and the merchant stays.
- **Closed until Phan approves** the prizes, the odds and the two numbers. To open: mode "Luôn hiện" for 62 to 81 and 85 to 87, in the code, the seed and on the admin page. 82 and 83 stand on maps of their own and stay out.
- After a restart five new ones come out at once. Quest 1863 (hand in 1385 at 411, five a day) has no reward in the data: number to be approved.

Side effect: the quests of 928, 1124, 1572, 1727 cannot be taken or handed in now, those of 61 only from 20:30 to 22:00, those of 2525 only on Saturday evening.

Not tried in the game or behind the sign-in of the page: tested with a false clock, and the SQL on an empty local Postgres.
