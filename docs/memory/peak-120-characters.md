# Peak characters of level 120

Built on 2026-12-25 by `bin/peakchar -set 120 -build` (`cmd/peakchar/plan120.go`). `-set 120 -fight` and `-set 120 -duel` only read. `-build` deletes and rebuilds the characters of all three accounts (`-only` does not narrow it), so nobody may be signed in on them. The level 160 characters are not touched by `-set 120`.

| Account | Character | Class and pet | HP | Attack | Defence | Chain / counter |
|---|---|---|---|---|---|---|
| peak4 | PeakPhan120 | Chiến Binh, Hắc Nhân Mã | 5,022,402 | 678,502 | 1,302,737 | 0 / 25, pet 14 / 95.6 |
| peak5 | PeakLien120 | Thợ Săn, Thỏ Baby | 4,223,346 | 790,560 | 951,808 | 0 / 0, pet 17.6 / 0 |
| peak6 | PeakKiem120 | Hiệp Sĩ, Thỏ Baby | 4,154,967 | 794,922 | 944,033 | 43 / 0, pet 17.6 / 0 |

- Stopped at level 120: gear (115 to 120), medals (`clevel`), star palace 9, awakening 55, skills, pets 125 (5 above the owner), pet gear 120. Features whose table names no level are full. No rebirth skills (6047 to 6157).
- Counter: the book Phản Kích is for dragon pets only, so Hắc Nhân Mã (class 1) cannot learn it. Its 95.6 comes from pet stones, talents, the soul Nghịch Tập, a carved medal, the suit Thanh Dạ and Ngưng Tụ. Phản Kích Pháp Thuật (50%, Sáng Thế Chi Phá) is a separate roll.
- Chain: the data gives chain to the knight only (Liên Hoàn Quyết +29, sword +4). The hunter has no source apart from food (+10 or +15 for an hour) and monster hearts of about 0.2 each.
- `prop_combo` and `prop_counter` of the creature table (35 and 10 for these pets) are added to the pet as percent since the evening of 25 December 2026.

## peak7: PeakThoSan120 (29 December 2026)

A hunter of level 120 with three pets, added beside the others with a one-time tool that is not in the repository. `-set 120 -build` neither knows nor changes it. Nothing about it has been tried in a fight yet.

| Pet (all level 120, evolved) | Role | Attack | Chain / counter |
|---|---|---|---|
| Thỏ Baby 1423 | chain | magic 659,636 | 52.6 / 8 |
| Hắc Nhân Mã 1677 | counter and chain | magic 544,483 | 49 / 98.4 |
| Đại Thánh Chí Tôn 2146 | damage | physical 960,062 | 26 / 10 |

- Character: HP 9,924,863, attack 1,728,286, defence 2,436,628. Gear, features and choices as PeakLien120, plus the skills of the divine weapon and the 213 titles of PeakChienBinh.
- The counter of the horse comes to 98.4 through five Gai Nhọn (60914, +8 each) in the energy stones. No energy skill gives chain.
- The suit of the monkey is Tường Vũ: 960,062 attack against 926,073 with Mị Ảnh.
- Books such as Cấm Kỵ and Mật Thư stand in for the plain ones they are made from; both kinds are never on one pet.
- Bag: the 297 things of Test160, spare gear of level 120 or below, money and points as Test160.
- No Kỳ Linh: it needs gear of level 150. No rebirth skills.
- `newPet` leaves the current HP of a pet at its first value. It was filled by hand here; without that a pet enters its first fight nearly dead.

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

Until 2026-12-25 the server stopped chain at 25% and counter at 30%. These limits came from its first commit and had no original source, and the client names none. They were removed and the chance now goes up to 100%. Phan agreed the same day. To go back, revert the commit "fix: chain and counter use their whole chance".

- It holds for bosses too: Mehdi Anh and Mehdi Em have 80 and 80, Rada 30 and 15. 78 creatures were above the chain limit and 34 above the counter limit.
- Since the same day a counter blow and the skill of Phản Kích Pháp Thuật can chain once by the chain chance of the one who strikes back. Phan remembers it from the published game; the client says nothing. For this PeakPhan120 got the book Liên Tỏa Phản Ứng (+14) in place of Vẻ Ngoài Yếu Ớt.
- The fights above ran with the old limits. With both changes, alone against Mehdi: PeakPhan120 8, PeakLien120 2, PeakKiem120 9 of 10, together 10; Rada and floor 11 still 0. The hunter gave 8, 4, 3 and 2 of 10 in different runs, so it is a close fight and not a clear change. The level 160 characters win and lose against the same bosses as before.
- Still self-made: one extra blow at 60% for chain, 50% for counter. Not built: the growing damage of Nhịp Đập Trái Tim when it chains.

## Mount level 19 (25 Dec 2026)

`peakchar` had stored mount level 19 without its experience, so the first feeding would have dropped the mount to level 0. It now stores 74540, the experience of level 19. The server also counts a stored level for at least the experience it takes (`expOfLevel` in `application/mount/progress.go`). The rows of 175, 177, 185, 186 and 187 were filled the same day; 176 was online then and is covered by the server's rule.
