# Shop Sách Đa Dụng (first named Sách Bắt Lag): food that raises stats and hunting books, for silver (30 Dec 2026)

Asked for by the owner: a window in the right column that sells the books bringing monsters, for 1, 3, 6 and 12 hours, for silver. The owner approved these three kinds the same day at half of the ten times first asked for.

- **Books**: Gặp Địch Tại Chỗ (buff 1203), Gặp Đầy Quái (1365), Gặp Địch Điên Cuồng (314). The original has 1, 3 and 6 hours of the first and 1 hour of the others. Seven longer ones are our own items 1000001 to 1000007 (`encounterBooks` in `internal/application/item/effect_long_buff.go`). A second book of the same kind adds its time. Experience books are not sold here.
- **Shop 137**, slots 1000056 to 1000067, silver only, one row of four lengths for each kind in this order: the window relies on it.
- **Price**: gold price of shop 35 x 5,000 x 5: 1,350,000, 3,150,000, 6,300,000 and 12,600,000 for the first two kinds, 1,875,000, 4,375,000, 8,750,000 and 17,500,000 for the third. 5,000 silver for one gold is the rate of 18 of the 26 goods which the original sells for both. Lengths without a gold price follow Gặp Địch Tại Chỗ: 3 hours cost 7/3 of one hour, then double and double again. `client-web/tests/huntBooks.test.ts` guards this; change it when the owner sets another rule.
- Prices are edited on `/dashboard/shops`; the window asks the server for the price of the moment and the server refuses an old one.
- **Food (first tab), shop 138**, slots 1000071 to 1000102, eight kinds in this order: combo, counter, crit, hit, speed, attack, HP, MP. The one hour food (382, 383, 384, 307, 378, 381, 374, 376) and Canh Khoái Khẩu Cực Phẩm (379, 3 hours) are the original ones; the 23 longer ones are our own items 1000008 to 1000030 with the same buff, so the strength is that of the original. The eight kinds run together.
- **Price of food**, approved by the owner on 30 December: silver price of the five-fight portion with the same effect x 24 portions an hour (30 seconds a fight, an estimate) x hours. Crit and hit have no portion for silver and take the price of combo. The owner first approved ten times that for all but attack, HP and MP, then the same day asked for the price of the restaurant of Đông Huyền Thành (Nhà Hàng Âu Dương, shop 21) for all food, so nothing is dearer now. The hunting books keep their price.
- The class column of the food (archers may not eat combo and counter food, hit food is for classes 1, 5 and 6) is kept from the original, but the server does not check it for any food.
- **Code**: `client-web/src/ui/huntBooksPanel.ts`, `src/game/huntBooks.ts`, button "Đa dụng" in `ui/sideMenu.ts`.

## To bring it live

`docs/database/live-data/2026-12-30_hunting_books_shop.sql` and `2026-12-30_buff_foods_shop.sql`, once each, and after them `2026-12-30_buff_foods_price.sql`, then a server restart and a client pack with `words`. No migration.

## Not tried

A purchase and a use on the running server.
