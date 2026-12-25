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

## Open: the limits of chain and counter

`MaxComboChance` 25% with one extra hit at 60%, `MaxCounterChance` 30% at 50% (`internal/domain/combat/damage.go`) come from the first commit of this server and have no original source. The client names no limit. Everything above 25 and 30 does nothing today. Raising both limits to 100% changed no result beyond chance, because the extra blow stays one weak blow. Phan decides whether to change the rule. Also not built: the growing damage of Nhịp Đập Trái Tim when it chains.
