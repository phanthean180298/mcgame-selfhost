# Bags of pet skill books (30 Dec 2026)

Asked for by the owner: random, unlocked bags for the points of the two pet arenas. Numbers and sources of the skills: `docs/research/2026-12-30_02_BI_DONG_TRUNG_CAP_PET_RESEARCH.md`.

| Bag | One of, at random | Đấu Pet (98) | Hoang Thú (136) |
|---|---|---|---|
| 1000031 Túi Quà Kỹ Năng Trung Cấp (Ngẫu Nhiên) | 2876 Trì Độn, 2877 Ma Tâm, 2878 Man Lực, 2879 Thuấn Ảnh, 2701 Thần Thánh Phủ Định, all intermediate | 10,000 | 10,000 |
| 1000032 Túi Quà Kỹ Năng Bị Động Trung Cấp | the 11 intermediate books 1386 to 1396 | no | 10,000 |
| 1000033 Túi Quà Kỹ Năng Bị Động Trung Cao Cấp | the same 11 and their high forms 2574 to 2584 | no | 15,000 |

- The bags are new things of our own. The original bag 3621 lets the player choose one of the five and is locked; it stays as it was, for its other sources. The original bag 3012 stays without contents.
- In the first two bags every book has the same weight, 100. In the third the high books have 60 against 100: the draw (`award_picker.go`) makes that 30% high and 70% intermediate, as the owner said on 30 Dec 2026, each book of a grade equally often. Supreme books (3216 to 3226, 20,000 points each in shop 98) are not in it.
- Contents and shares are rows of `data.bag_contents`, edited live on `/dashboard/box-items/<id>`; prices on `/dashboard/shops`.
- Bag and book are unlocked and can be traded. A locked bag would give a locked book.
- Not approved, so not done: the sale of the 11 intermediate books for gold in the big shop (hidden slots 3884 and 3889 to 3896).

## To bring it live

`docs/database/live-data/2026-12-30_passive_book_bags.sql` once, after `2026-12-30_wild_arena_shop.sql`, then a server restart and a client pack with `words`. No migration.

## Not tried

A purchase and an opening on the running server.
