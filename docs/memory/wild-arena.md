# Hoang Thú Tranh Hùng: the arena of ordinary pets (30 Dec 2026)

Asked for by the owner, who also approved the name. It is Đấu Pet once more, for ordinary pets only, with its own points and shop. See `pet-arena.md` for the fights, orders and films, which are shared.

## What differs from Đấu Pet

- **Ordinary pet**: `catchable` above 0, class not 10 (divine beast) and standing on a map (`gamedata.Manager.IsWildPet`): 167 kinds. 28 kinds can be caught by their data but stand on no map; they stay out. Pets sold in shops that stand on no map, such as Hổ Bì Dương and the Tân Niên cattle, may not enter either (the owner, 30 Dec 2026). The server checks when a team is entered and again in every fight; the window only lists the pets the server names.
- **Season 1001** keeps teams, ranks, daily fights, waits and last week's ranks apart in the tables of the pet arena. No new tables.
- **Points**: currency 245, `wildPnt`, "Điểm Hoang Thú". Paid by the weekly rank award only, as in Đấu Pet. The award table `wild_arena_week` starts with the same numbers and is edited on the admin page.
- **Shop 136**: 57 goods in seeds, slots 1000005 to 1000055, 1000068 to 1000070 and 1000104 to 1000106 (three bags with random pet skill books at 10,000, 10,000 and 15,000, see `pet-skill-book-bags.md`) (1000056 to 1000067 belong to the shop of hunting books). 25 goods of shop 98, without its skill books and the two Mật Bảo chests, at about 75%, in steps of 50 as the owner asked (150 becomes 100, since 150 would be no discount; goods of 80 or less keep small prices: 15, 30, 60, 40, 8); Nội Đơn Huyền Thú (0.13) 1,000; 19 blue pet bags 2,000, Long Tiểu Thanh 6693 among them; the four Tứ Linh bags 4,000 (the owner: Chu Tước, which the data calls Kim Tước 6797, Huyền Minh Linh Vũ 6861, Bạch Hổ Cuồng Nộ 6974, Lôi Lân Ảnh 7036; elsewhere they cost gold only, in shop 123 at Đông Huyền Thành); the orange illusion pet bags 3731 to 3735 1,500 (the owner said four, the data has five). Prices are edited on `/dashboard/shops`; the price shown in the game follows with the next client pack. The owner asked on 30 Dec 2026 to have this list on the admin page and approved it; the page names the shop from `OTHER_SHOPS` in `dashboard/src/lib/shop-slots.ts`.
- The button "Hướng dẫn" opens a guide of its own (`WILD_GUIDE` in `petArenaPanel.ts`); keep it true when a rule changes.
- Wins count for the same achievements and the same diary task as Đấu Pet.

## Code

- `internal/application/petarena/wild.go` (rules, `WildName`), `handlers/petarena/wild.go`: the calls and answers of Đấu Pet with `Wild` behind them; `replayPetFight` is shared.
- `client-web/src/game/petArena.ts` (`WILD_ARENA`, `PET_ARENA`), `ui/petArenaPanel.ts` takes the kind, `ui/sideMenu.ts` button "Hoang Thú".

## To bring it live

A database that has its seeds needs `docs/database/live-data/2026-12-30_wild_arena_shop.sql` once, since migrations hold no rows. Then a server restart and a client pack with `words`.

## Not tried

A real entry, fight, award and purchase on the running server.
