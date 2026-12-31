# Peak characters of level 120

Built on 2026-12-25 by `bin/peakchar -set 120 -build` (`cmd/peakchar/plan120.go`). `-set 120 -fight` and `-set 120 -duel` only read. `-build` deletes and rebuilds the characters of all three accounts (`-only` does not narrow it), so nobody may be signed in on them. The level 160 characters are not touched by `-set 120`.

| Account | Character | Class and pet | HP | Attack | Defence | Chain / counter |
|---|---|---|---|---|---|---|
| peak4 | PeakPhan120 | Chiến Binh, Hắc Nhân Mã | 5,022,402 | 678,502 | 1,302,737 | 0 / 25, pet 14 / 95.6 |
| peak5 | PeakLien120 | Thợ Săn, Thỏ Baby | 4,223,346 | 790,560 | 951,808 | 0 / 0, pet 17.6 / 0 |
| peak6 | PeakKiem120 | Hiệp Sĩ, Thỏ Baby | 4,154,967 | 794,922 | 944,033 | 43 / 0, pet 17.6 / 0 |

- Stopped at level 120: gear (115 to 120), medals (`clevel`), star palace 9, awakening 55, skills, pets 125 (5 above the owner), pet gear 120. Features whose table names no level are full. No rebirth skills (6047 to 6157). Class skills stop at level 9 since 29 December (class rank 4).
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

### Lôi Lân Ảnh of PeakThoSan120 (30 December 2026)

Pet 2211 (creature 2293), level 120, added for Phan with the one-time tool as a chain and counter pet. It is the battle pet now; the rabbit rests.

- Build: strength; Tường Vũ and Lân Hành (2410, 2411); souls 100, 50, 200, 250, 300, 450, 700, 840; stones 18, 5, 29, 35, 53, 60; energy skills two Gai Nhọn (60914) and six Phá Quân Thủ (60934); books 4772, 1673, 1621, 1550, 4768, 4769, 3473, 4765, 2256, 2259, 2257, 2258. Only one Phản Kích book, although the server lets a pet learn both.
- In battle: HP 4,791,938, attack 1,108,711, chain 37.6, counter 97. Of the chain 8 comes from the engraving 253, whose five medals are not the worn ones.
- Against Rada of the handbook (NPC 2468, 196,608,000 HP), 60 simulated fights each, Lôi Đình Thần Phạt every round. With Tấn Tiệp Thủ Hộ (3426): 16.9 million a turn, 1.49 blows, 7.3 million a counter, won 60 of 60 in 8.9 rounds. Without: 7.3 million a turn, 3.2 million a counter, 15.1 rounds.
- With plain attacks it does not win: only the skill taunts Rada into hitting the pet, and counters come from that.
- A pet built inside a transaction that is rolled back has no element from its gear in the simulation, so its damage against Rada reads about a third too low. Measure again after writing.

## Reborn (30 December 2026)

Phan had characters 175, 176, 177, 185, 186, 187 and 775 reborn, so that their mounts, the rebirth skills of the level 160 ones and Ma Pháp Bí Trận keep the rules. `rebirth_level` and `rebirth_exp` were set to 1, the lowest military rank (Lính Mới), straight in `player.character_progression`. That adds no strength: the rank only opens things (`prabuff` trains by rank, up to 18 at 1,043,200). PeakKiem160 (780) and Hạo Thiên (777) are not reborn. The way to be reborn in the game is still missing.

## All peak characters raised, and peak8 (29 December 2026)

Done with a one-time tool that is not in the repository. No fight was tried afterwards.

| Character | HP | Attack (magic for PeakDanhY) | Attack of the main pet |
|---|---|---|---|
| PeakChienBinh | 14,245,283 to 14,634,083 | 1,745,371 to 1,803,931 | Lôi Lân Ảnh 1,162,173 to 1,402,220 |
| PeakXaThu | 4,339,521 to 11,483,794 | 682,073 to 1,681,208 | Momo 307,068 to 502,019 |
| PeakDanhY | 4,426,530 to 11,688,265 | 644,354 to 1,565,903 | Đại Thánh 677,398 to 1,007,611 |
| PeakPhan120 | 4,049,228 to 10,885,476 | 565,881 to 1,505,677 | Hắc Nhân Mã, magic 531,586 to 593,639 |
| PeakLien120 | 4,583,346 to 11,040,525 | 790,560 to 1,737,399 | Thỏ, magic 596,199 to 666,112 |
| PeakKiem120 | 4,936,363 to 11,265,644 | 814,437 to 1,764,256 | Thỏ, magic 499,098 to 569,011 |
| PeakThoSan120 | 9,924,863 to 11,040,525 | 1,728,286 to 1,776,886 | unchanged |

- Raised where it was lower: magic crystal pool 0, star palace `addition` 5, skills of the divine weapons, the class skill of the level 80 book, the 213 titles, pet books and energy skills, pet carvings (count only in fights between pets), Kỳ Linh on the two level 160 characters without it (its maxima are guesses of this server).
- `peakchar` wrote the crystal pools as 1 to 16 while the game counts 0 to 15, so pool 0 (HP +120,000) was missing. Characters built before 29 December and PeakThoSan120 were filled by hand.
- Until 31 December 2026 `peakchar` left out the numbers of titles, so its sheets, `-fight` and `-duel` showed characters with about half their life and attack (PeakXaThu 7,568,638 HP instead of 13,897,585). Mended in `world.go`; the life of 175, 176, 177, 185 and 187 now equals their newest fight logs. Nothing in the characters was wrong: `-build` and `-check` do not use these numbers, except that a fresh character started below full life. The titles came on 29 December, so the fights of 25 December stand.
- Not given, because the server does not apply or build them: Mệnh Hồn gems and the magic array of the character, rebirth skills.

### Glove, costume and flyer (29 Dec 2026, evening)

All eight characters had missed these three places or wore weak ones. Each now wears a glove (1131, level 30, best orange, 10 stars, 10 holes with the same 10 gems as the other gear; PeakKiem120 kept its glove 1127), costume 2081 Thời Trang Tinh Linh (HP and MP +50%) and flyer 2297 Tuần Lộc Tinh Không (HP +70%, speed +100, level 50). What they wore before lies in the bag. That makes 130 gems. Whether costumes and flyers can hold gems: `equipment-modifications.md`.

| Character | HP before | HP after |
|---|---|---|
| PeakChienBinh | 14,634,083 | 15,916,824 |
| PeakXaThu | 11,483,794 | 13,878,287 |
| PeakDanhY | 11,688,265 | 14,125,393 |
| PeakPhan120 | 10,885,476 | 14,843,228 |
| PeakLien120 | 11,040,525 | 13,342,592 |
| PeakKiem120 | 11,265,644 | 13,148,396 |
| PeakThoSan120 | 11,040,525 | 13,342,592 |
| Hạo Thiên | 3,786,568 | 5,195,747 |

PeakPhan120 had its armour (Thiên Tôn Giáp) in the bag since the morning of 29 Dec, so it had no maker and star set. It is on again: attack 1,505,677 to 1,624,421.

peak8 is **Hạo Thiên**, a knight of level 50: HP 5,195,747, attack 600,442, defence 1,077,805, speed 132,540, critical 194.6, pierce 100.7, final physical damage 69.74 (with the event titles below, glove, costume, flyer and the gems of the next paragraph). It is built for pierce, speed and critical, not HP: all points in agility, soul line of all 12 gear pieces on pierce, HP line of the sub weapons changed to speed, HP runes changed to pierce. Gear of level 45 to 50 with 10 stars. Sublimation 50 stands only on the weapon (137) and the off-hand (152); `CanSublime` asks for gear of level 50, so the other ten pieces cannot have it. Pets, all orange (growth 2.5) and level 55: Huyền Minh Linh Vũ (the orange turtle a level 50 owner can use, Rùa Nika needs level 100), Momo, and 23 more in the guard places. Not open at level 50: star palace, awakening, fairy, soul gems, wings, Kỳ Linh.

Its gems follow Phan (29 Dec 2026): resistances on two pieces only, everything else on final physical damage. A resistance gem gives 35 points of percent, so the old 455 to 1,715% were wasted. Glove and belt hold all eight kinds (the glove has no seals, so it costs no pair), the seals of the belt are resistances too: stun, sleep, poison, paralysis and rage 140, confusion 175. The other 11 pieces have Xảo gems over Thần seals in all 110 places: each pair of agility and spirit gives property 62, 0.134 at seal level 5, together 14.74 (55 to 69.74). Against the old gems: attack -2.4%, critical -3, speed +5,401, hit +25, dodge +21, so a normal blow is about 6% stronger before defence. The other peak characters still have the old gems. Battles cut the decimals of this number (`effective.go`, `int64(c.FinalEnhPhyHurt)*10`), so 69 counts.

It was first built with the 213 titles, the mount and Ma Pháp Bí Trận (HP 8,565,349, attack 1,315,930). They were taken away the same evening: the client opens the mount tab and Ma Pháp Bí Trận only for reborn characters (`CHARACTORPANEL_S[81]`, `MAGIC_ARRAY_PANEL_U[31]`), and every owned title of kind 2 counts at once, among them the champions of all four groups. It wears 24 (Vô Uý Chi Hồn level 3, bought with war merit at NPC 698). The other titles, checked on 29 Dec 2026 against quests, events and medals (rules in `title-system.md`):

- War merit, top level: 48, 27, 30. Quests: 7, 9, 10, 11, 16. Event quests open at 50: 156, 314, 357, 424, 425.
- Events with a level limit of 50 or less: Kỳ Thạch 325 to 330 and Ảo Cảnh 321 to 323 (50; the Ảo Cảnh ones carry no numbers), Chiến Trường Dũng Sĩ 229 (50), Giác Đấu 92 (30), Đấu Pet 436 (35), fishing 142, quiz 147 (no limit found).
- Event medals without a level limit: 82, 83, 90, 99, 100, 157, 218, 259, 260, 288, 315, 316, 317, 427 (50), and 354, 459, 466. 99 (Bá Vương Vô Song) and 100 count only when worn.
- 92, 354, 436, 459 and 466 end on 28 Jan 2027.
- Left out: Tranh Bá (level 80), Tula (80), Rèn Luyện (130), Đông Huyền ranks (Ma Binh, 120), VIP, couples, forum staff.

### Corrected by the rules of the original (29 Dec 2026, night)

The rules and the check: [rules-for-made-characters.md](rules-for-made-characters.md). Where a number above differs, this paragraph counts.

- Pet stars had no growth: 12 stars now add 1.56 (quality 2.90 to 4.46). Main pets, attack or magic: Lôi Lân Ảnh 1,404,751, Momo of PeakXaThu 689,898, Đại Thánh of PeakDanhY 1,314,422, Hắc Nhân Mã of PeakPhan120 754,884, rabbits 835,314 (PeakLien120), 713,548 (PeakKiem120), 825,302 (PeakThoSan120), Momo of Hạo Thiên 237,143.
- Class skills of the four level 120 characters went from 10 to 9, five of Hạo Thiên from 7 and 6 to 5. Class ranks are set: 5 at level 160, 4 at 120, 2 at 50.
- All gloves are white and keep stars and gems. Those without VIP wear 1126 (level 100), Hạo Thiên 1123 (level 20). PeakKiem120 has VIP and keeps 1127.
- The main magic weapon of Hạo Thiên had the numbers of rank 8 at level 15 and now has the top of rank 7.
- Hạo Thiên after this: HP 4,678,771, attack 587,050, speed 129,710. PeakPhan120 HP 14,749,526; PeakLien120 attack 1,721,245, PeakKiem120 1,751,106, PeakThoSan120 1,760,738.

## peak9: PeakKiem160 (30 December 2026)

A knight of level 160 built for chain, character 780, added with a one-time tool that is not in the repository. `-set 160 -build` neither knows nor changes it. `peakchar -check 780` gives 0 faults.

| | HP | Attack | Critical | Armour pierce | Chain |
|---|---|---|---|---|---|
| Character | 6,938,513 | about 953,000 | 259 | not measured apart | 68.37% (93.37% with both foods) |
| Thỏ Baby (evolved, level 160) | 4,033,671 | magic 933,673 | 114.5 | 16.5 | 54.58% |

- Chain of the character: Liên Hoàn Quyết 10 +29, sword 2145 +21 (6 in the table, times 3.5 for orange Trác Việt), monster hearts +11 (the best filling of the five boxes, searched over every kind of heart). No title, gem, medal, Kỳ Linh line or rune gives chain to a character. Food gives +10 or +15 for a time.
- Seals do give chain: a pair of strength and intelligence is property 12, 0.067 a hole at seal level 5, 7.37 for 11 pieces of ten holes. Since 30 December 2026 these 11 pieces of the character have Lực gems over Trí seals, as Phan asked (final physical damage 115.78 to 101.04); the belt keeps its resistances. The server used to round each hole to 0; since the mend of 30 December 2026 (yes of Phan: "giữ lấy đủ 0.67 mỗi món") it sums all holes and keeps the fraction, so a piece gives its whole 0.67.
- Ceiling: 68.37 bare, 93.37 with both chain foods (61 and 86 before the seals were mended). Hải Tiên Toàn Gia Phúc (382, +15) and Hải Sản Xào Toàn Gia Phúc (1638, +10), one hour each, are two buffs and add up in the server; the two rows share one picture code, so whether the original let them run together is not known. The character has 99 of each and 12 hours of both from 30 December 2026.
- Looked through for chain (property 12) on 30 December 2026, none found for a character: refined lines of sub magic weapons (client `ACTIVATE_MW_PRO` has 1, 2, 4 to 9, 11, 13, 27 only) and their skills, Kỳ Linh (`qiLingPlan` of the client), gear sets (combo is 18 there, no set has it), carvings, feathers, stars, awakening, gear souls, titles, runes, black stones, war sprite, `data_tbl_prs_*`, medals of the character. Duy Trì Tín Ngưỡng (5113 to 5118) names chain, but no size is known and no creature or item gives it.
- Only buffs of allies in a fight (+20 or +30, such as 3164 and 3165) lead over 100, and no player class or creature was found that owns the skills which give them. In 30 simulated fights each, the most chains in one fight against Hành Lang 11 were 15 at 61, 22 at 68, 23 at 83 and 28 at 113.
- Chain of the pet: 35 of the creature, 14 of Liên Tỏa Phản Ứng 3, 5.58 of Bão Tố. The carved medal Cực Quang Chi Tài (255, chain +10) counts since the mend of 30 December 2026 (property 12 in `feature_props.go`, asked for by Phan): 64.58, and 73 with Tiếng Thét Long Thần 10 (205, +8) in a pet place.
- Titles, ten without an end: 403 worn, 229, 82, 288, 328, 325, 335, 425, 156, 90. Each is the top of its family and none names a class. The data has the medal of all but 229 (Chiến Trường Dũng Sĩ, level 50); 335 needs level 130. How a player gets the medal of 403, 82, 288, 425 and 156 is not in the data.
- Left out: Hào Quang Chiến Thần and Chiến Thần Bảo Hộ (test skills, no way to learn), rebirth skills, mount, Ma Pháp Bí Trận. The guild skills are in, as on the other peaks.
- Souls of the gear: armour pierce at the highest number the table names, nothing where it names none.

Fights against a boss with the fight code of the server, 30 each, stopped at round 30, the knight always using Bài Sơn Đảo Hải 10, no healer:

| Boss | Won | Turns of the knight | Chained | Per fight, mean and most | Longest run in a row |
|---|---|---|---|---|---|
| Mehdi | 30 of 30, 2 rounds | 60 | 16 of the 24 blows that did not kill | 0.5 / 1 | 1 |
| Rada | 0 of 30 | 213 | 126 (59%) | 4.2 / 10 | 7 |
| Endless Corridor 11 | 0 of 30 | 227 | 128 (56%) | 4.3 / 14 | 6 |
| Rada, food +15 | 0 of 30 | 210 | 161 (77%) | 5.4 / 12 | 12 |
| Endless Corridor 11, food +15 | 0 of 30 | 323 | 244 (76%) | 8.1 / 23 | 13 |

One cast chained at most once then, at 60% of its strength.

With the chain rules of 30 December 2026 (`battle-combat.md`), new hearts, strength and intelligence on the belt too, medal 205 and both foods: PeakKiem160 has 99.04 chain, its rabbit 73. 20 fights a row, one character and its pet, no potions, set up in memory and rolled back:

| Who, best way | Floor 7 | 8 | 9 | 10 | 11 | Blows of a plain attack, damage a turn |
|---|---|---|---|---|---|---|
| PeakKiem160, plain attack | 20 | 5 | 3 | 0 | 0 (88% of enemy life left) | knight 10.3, 35 to 43 million; rabbit 3.5, 3.5 million (its skill: 9.4 million) |
| PeakChienBinh, Lôi Lân Ảnh chain 42, counter 81, skill | 20 | 6 | - | - | 0 | pet 1.7; 2.9 million a counter |
| PeakChienBinh, Lôi Lân Ảnh chain 32, counter 101, skill | - | 12 | - | - | - | pet 1.5; 2.6 million a counter |
| PeakPhan120, Hắc Nhân Mã chain 55, counter 109 | 20 | 0 | - | - | 0 | pet 2.4, 1.5 million (its skill: 8.6 million); 0.4 million a counter |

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
