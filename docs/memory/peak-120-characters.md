# Peak characters of level 120

Built on 2026-12-25 by `bin/peakchar -set 120 -build` (`cmd/peakchar/plan120.go`). `-set 120 -fight` and `-set 120 -duel` only read. `-build` deletes and rebuilds the characters of the three accounts, so nobody may be signed in on them. The level 160 characters are not touched by `-set 120`.

| Account | Character | Class and pet | HP | Attack | Defence | Chain / counter |
|---|---|---|---|---|---|---|
| peak4 | PeakPhan120 | Chiến Binh, Hắc Nhân Mã | 5,022,402 | 678,502 | 1,302,737 | 0 / 25, pet 0 / 95.6 |
| peak5 | PeakLien120 | Thợ Săn, Thỏ Baby | 4,223,346 | 790,560 | 951,808 | 0 / 0, pet 17.6 / 0 |
| peak6 | PeakKiem120 | Hiệp Sĩ, Thỏ Baby | 4,154,967 | 794,922 | 944,033 | 43 / 0, pet 17.6 / 0 |

- Stopped at level 120: gear (115 to 120), medals (`clevel`), star palace 9, awakening 55, skills, pets 125 (5 above the owner), pet gear 120. Features whose table names no level are full. No rebirth skills (6047 to 6157).
- Counter: the book Phản Kích is for dragon pets only, so Hắc Nhân Mã (class 1) cannot learn it. Its 95.6 comes from pet stones, talents, the soul Nghịch Tập, a carved medal, the suit Thanh Dạ and Ngưng Tụ. Phản Kích Pháp Thuật (50%, Sáng Thế Chi Phá) is a separate roll.
- Chain: the data gives chain to the knight only (Liên Hoàn Quyết +29, sword +4). The hunter has no source apart from food (+10 or +15 for an hour) and monster hearts of about 0.2 each.
- `prop_combo` and `prop_counter` of the creature table (35 and 10 for these pets) are not added to the totals; the unit is unknown.

## Fights (10 each, no potions or food)

| | Mehdi | Rada | Floor 11 |
|---|---|---|---|
| PeakPhan120 | 8 | 0 | 0 |
| PeakLien120 | 8 | 0 | 0 |
| PeakKiem120 | 10 | 0 | 0 |
| Together | 10 | 0 | 0 |

An earlier run of the same fights, before the skill cost changes were final, gave the hunter 3 of 10 against Mehdi, so ten fights say little about one or two wins.
In 40 duels each: counter against hunter 18, counter against knight 17, hunter against knight 23 wins for the first.

The level 160 characters without their rebirth skills win and lose against the same bosses as before (PeakDanhY alone against Mehdi 1 of 10 in time instead of 3).

## Limits of chain and counter

Until 2026-12-25 the server stopped chain at 25% and counter at 30%. These limits came from its first commit and had no original source, and the client names none. They were removed and the chance now goes up to 100%. The coordinator decided this on the recommendation of this work; Phan has been asked and has not answered. To go back, revert the commit "fix: chain and counter use their whole chance".

- It holds for bosses too: Mehdi Anh and Mehdi Em have 80 and 80, Rada 30 and 15. 78 creatures were above the chain limit and 34 above the counter limit.
- The fights above ran with the old limits. The same fights and duels of the level 120 characters without the limits, bosses included, gave Mehdi 9, 4 and 10 of 10 alone and 10 together, and no win against Rada or floor 11. The level 160 characters were not tried without the limits.
- Still self-made: one extra blow at 60% for chain, 50% for counter. Not built: the growing damage of Nhịp Đập Trái Tim when it chains.
