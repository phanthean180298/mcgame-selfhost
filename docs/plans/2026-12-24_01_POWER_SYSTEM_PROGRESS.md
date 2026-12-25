# Power system check: progress

Read `2026-12-24_POWER_SYSTEM_HANDOFF.md` first (accounts, template ids, state shapes, caps).
Rule: numbers come from the client or the data tables. Anything else is listed under "No original data" for Phan.
"Checked" below means compared by reading the client code and tables.

## Fixed

| Feature | What was wrong | Now | Source |
|---|---|---|---|
| Pet contract (Khế Ước) | bonus went to the character; 10 exp a try | percent HP / speed / attack / magic attack to the evolved pet in battle, hunter extra added; 20 exp a try | `PetEvolutionPanel.as` updateContract, `PET_EVOLUTION_PANEL_U[4][2]` |
| Soul refining (Luyện Hồn), awakening, explorer medal, stars from old astrology data, imprint, magic crystal | rate properties under 1 were multiplied by 100: 0.98 crit resist became 98 | value kept as the client shows it; only 62/63 (59/60) of awakening are fractions of one | `TrainSoulPanel.as`, `AwakenPanel.as` + `AWAKEN_PERCENT_PROP`, `ExplorerMedalPanel.as` |
| War sprite | low totals of 13/14/31/59-63 were multiplied by 100 again | raw/10000 or raw/100 as the client | `WarSpritePanel.as` onUpdateTotalPropCvs |
| Hit, dodge, critical, death immunity (34) | every row rounded to a whole number, so 100 medal levels could give 0 | fractions are summed and kept | client shows two decimals |
| Practice array, medals, buffs | percent bonuses rounded to whole percent | decimals kept | `PLAYER_PARBUFF_*` tables |
| Pet handbook | properties 31, 32, 58 of entries and series were dropped | they reach the pet | handbook table |
| Locked line of gear | added as a flat number | a percent of the main line, bound pieces only | gear tip |
| Stars on pet gear | no effect | same multipliers as character gear | pet gear tip |
| Kỳ Linh gear | 59/60/62/63 a hundred times too small | percent as the client shows | gear tip |
| Character runes | 34/59/60/62/63 a hundred times too small | raw / 100 | decoration panel |
| Pet critical, combo, counter, death immunity | rounded to whole numbers | two decimals kept | pet panel |
| Pet guard (Hộ Vệ) | gave no stats at all, wrong highest level, gold and token swapped | full formula, levels 5 and 30 | `docs/memory/pet-guard.md` |
| Passive skills of the character (class, guild, magic weapon) | gave nothing | buff rows and text numbers count; target 1 reaches owner and pet | `docs/memory/passive-skills.md` |
| Books and gear of divine beasts | compared the pet kind (`class_ids`, 10 for all of them) with the class list: no gear, no class skill; common books were cut down to one family | `class_id` and the book's own class and quality, as the client | `PetFuncPanel.as` setBookInfo, `docs/memory/pet-system.md` |
| Penetration (14) of the pet | gear and skill bonuses went to the final damage cut `finalPraDef` | they go to `finalDefy`; life and mana steal (41/42) no longer raise the damage cut | `PetManagerPanel.as`, `defy_props_test.go` |
| Shining set (all gear 8, 9 or 10 stars) | gave nothing, `starType` always 0 | HP +10/20/30%, attack and magic attack +5/10/15% by the lowest piece | `CHARACTORPANEL_S[26]`, `CharactorInfoPanel.as`, `star_set.go` |
| Awakening (Giác Tỉnh) | the level was never saved, so it gave nothing after the next load; only the last level counted | saved by `player.upsert_character_awaken_progression`; all levels up to the current one are added up | `AwakenPanel.as` sums levels 1 to `awakenLevel` |
| Damage cut (15/16) of passive skills (Cường Thể, Thần Thánh Trị Liệu) | dropped | reaches `finalReduceHurt1` and `finalReduceHurt2`, which the battle code already reads | skill text, buff table |
| Natural energy panel | old `starsNow` rows counted as a second Tinh Cung | gives no stats | `AstrologicPanel.as` |
| Critical damage (71) of the pet guard and of monster hearts (Ma Tâm) | 0.53 was read as 0.53% and rounded away in battle | a fraction of one: 0.5316 of a full guard is +53.16% | `TipEquip.as` divides the suit line by 10000 and shows 0.20 for +20%, `PetGuardPanel.as` and `TipMonsterHeart.as` use the same scale |

## Compared with the highest values of the original (25 December, tables and client code)

Measured on PeakChienBinh, divided by the percent bonuses of the whole character (HP x2.09, attack x2.09, defence x1.89, speed x1.45):

- Awakening, soul refining, war sprite: 60,000 HP, 15,000 attack, 6,000 speed. Equal to the tables.
- Explorer medal: 130,500 HP, 41,500 attack, 59,000 defence. Equal.
- Tinh Cung level 12: 12,000 HP, 3,000 attack. Equal.
- Heiyaoshi: 180,000 HP. Figures 11 to 20 in the full figure table are exactly 1 + our second stage factor times figures 1 to 10, for all properties, so the factors are right.
- Pet guard: the properties measured equal `PET_GUARD_MAX_PROP`, once critical damage is fixed.
- Not compared as a number: whether the percent bonuses should multiply everything or only a part. The client gets the finished stats from the server and does not show it.

## Checked, no difference found

Maker set percents, mount, pet talents, real soul, practice tables, medal scale, war sprite battle multiplier.
Gear stars, side lines, gems, feathers, magic weapon growth, active sets, sublimation, pet suits, Ma Tâm, dress and decoration places, Mật Bảo, imprint, stone seal, pet soul and pet stones, fairy, Heiyaoshi totals, class rank (gives no stats), pet aptitude, star growth and Vũ Hóa, carve (counts only in pet arena and training room).

## Battle code

Commit `56a73d7` (pet thread) reads penetration, death immunity, fractions and a freshly computed pet. Boss fights wait for the server restart with that build.

## No original data (Phan decides)

- HP of Dịch Cân Kinh and Hữu Dưỡng Thuật (level 6 to 10) and Kết Giới Tà Năng: the text says "a certain amount". None is given.
- Phong Thần Bạo Nộ (2611 to 2613): BOSS family skill with no book in the data. The BOSS family books list no skills.
- Titles: all 472 rows have an empty buff, so a title gives no stats.
- Highest values of the Kỳ Linh lines are guesses. The client text also says no more than two Kỳ Linh pieces worn, which does not fit its bonus for twelve.
- Whether stars raise the locked line too: the tip does not say, taken as no.
- Chance of x2 and x3 contract exp: the client says it exists, no odds. The server never doubles.
- Reborn (chuyển sinh): the quest chain needs level 200 in the data while the level cap is 160, so nobody can reach it. The client shows no direct stat for it; it opens practice array levels, skills and quests.
- Coefficients that turn the five attributes into attack, HP and so on: server-made.

## Peak characters

**Pet skills changed after the measurements (25 December).** The pet thread gave the peak pets the skills they are born with. According to it Momo lost Tỉnh Thần, Đại Thánh Chí Tôn lost Tỉnh Thần and Cổ Long Chi Hồn Siêu Cấp, and Lôi Lân Ảnh loses Tỉnh Thần at the next restart. The sheets, boss fights and duels in this file are from before that, so they are slightly off; not measured again.

Other threads now check equipment, crafting and pet training, and all items. Stat totals, the damage formula and the fights stay with this file's thread.

**Do not run `peakchar -build` or `-parts` without asking Phan (25 December).** Phan plays PeakChienBinh (peak1), which was given 1 billion of each of the 72 currencies; `-build` deletes the characters of all three accounts. `-fight` only reads.

`cmd/peakchar` deletes and rebuilds one level 160 character on each of `peak1` to `peak3` (`-build`), prints their sheets (no flag), or shows what each feature adds (`-parts`). The server code computes the stats; the tool only writes levels, items and feature states. It needs the `HOST_RUN_ENV` variables of the Makefile and the accounts must be signed out.

`-parts` changes one feature at a time in the database (about 100 for each character: gear, magic weapons, wings, passives, features, pet), prints every number that moves and puts it back; about 70 seconds. Every one moves a number, except Phóng Thích Năng Lượng, Suy Tiến Trang Trí, Suy Yếu Linh Hồn and Phong Thần Bạo Nộ, which only work in battle. Let it finish: do not pipe it into `head`. If it is cut off, run `-build` again.

Sheets with 10 star gear, awakening 77 and the right gems, 25 December (built again after the critical damage fix: same numbers, critical damage of every pet now +53.16%):

| | HP | attack | magic | defence | speed |
|---|---|---|---|---|---|
| PeakChienBinh, Lôi Lân Ảnh | 3,394,738 | 734,737 | 421,231 | 1,416,530 | 143,360 |
| PeakXaThu, Momo | 2,603,712 | 682,073 | 537,500 | 998,218 | 145,319 |
| PeakDanhY, Đại Thánh | 2,655,918 | 488,573 | 644,354 | 1,024,449 | 143,300 |

Earlier builds differed because the crafting roll swapped the HP and speed lines of the main magic weapon. The tool now writes those lines from the template.

Not checked yet:

- Phong Thần Bạo Nộ on the pet of PeakDanhY is set by hand, because no book teaches it.
- The maker set and the shining set look at gear places 0 to 10. Place 11 is also worn but not looked at; the client does not say whether it should be.
- The admin page writes the awakening level on the character, where it is not saved.
- Left out: Kỳ Linh (guessed maxima), titles, VIP daily buff, growth from star pills.

## Boss fights, 25 December

`peakchar -fight` (`-only <names>` for some of them) starts the fight with the server's combat service and plays the rounds with its turn processor, each fight ten times. It does not go through the network, so the client was not tried. Battle code of commit `20776b2`; Phá Toái was not used, because its text says it does nothing here (the pet thread checks that skill).

| Fight | Won by round 30 | Rounds needed without the limit | Boss life left at round 30 |
|---|---|---|---|
| ChienBinh, Mehdi | 10/10 | 10 to 15 | 0% |
| XaThu, Mehdi | 9/10 | 19 to 38 | 3% |
| DanhY, Mehdi | 8/10 | 17 to 45 | 3% |
| Together, Mehdi | 10/10 | 4 to 10 | 0% |
| ChienBinh, Rada | 0/10 | 72 to 103 | 63% |
| XaThu, Rada | 0/10 | 214 to 307 | 88% |
| DanhY, Rada | 0/10 | 119 to 186 | 80% |
| Together, Rada | 0/10 | 41 to 62 | 37% |
| ChienBinh, floor 11 | 0/10 | 64 to 90 | 60% |
| XaThu, floor 11 | 0/10 | 136 to 270 | 81% |
| DanhY, floor 11 | 0/10 | 62 to 81 | 52% |
| Together, floor 11 | 3/10 | 25 to 37 | 7% |

Life of the bosses: Mehdi two of 48,254,062; Rada 835,993,600; floor 11 four of 160,563,200.

Found, all without original data, so Phan decides:

- **A fight ends at round 30 as a loss** (`combat.MaxRounds`). No such limit was found in the client. It is the only reason Rada is never beaten.
- **The bosses cannot hurt these characters:** the mean blow is 40 to 340 against 2.6 to 3.4 million HP, nobody ever fell. Damage is multiplied by `C / (C + defence)` with `C = 300 + 5 × level` = 1,100, which was made for small numbers; a defence of 1.4 million lets 0.08% through. The same formula makes the characters' own damage all or nothing: a blow that pierces the defence does up to 30 million, one that does not about 0.1 million.
- **The bosses only use the plain attack.** They have no row in `data_tbl_creature_skill`; Rada and floor 11 name an AI script (196 to 200) that is not in the data. `NPCAISelector.SelectCommand` always attacks.
- Pet skills with no effect outside battle: 3217, 3221, 4030, 2613.

### New damage formula, approved by Phan on 25 December

**Self-made, not from the original.** The share of a blow that passes the defence is `C / (C + defence)` with `C = max(300 + 5 × level, attack of the attacker)`, magic attack for magic (`defenseReduction` in `internal/domain/combat/damage.go`). It counts only when a monster is on one of the two sides; between players and their pets `C` stays `300 + 5 × level`. Damage changes only for an attacker whose attack is above the old `C`. The limit of 30 rounds stays. The two bullets above on the round limit and the damage describe the old formula.

Won by round 30, ten fights each, with the code of the server (rounds a win needs):

| | Mehdi | Rada | Floor 11 |
|---|---|---|---|
| ChienBinh | 10 (5 to 7) | 0 (46 to 57) | 0 (32 to 36) |
| XaThu | 10 (11 to 17) | 0 (127 to 153) | 0 (58 to 62) |
| DanhY | 10 (10 to 23) | 0 (122 to 149) | 10 (24 to 26) |
| Together | 10 (3 to 4) | 7 (25 to 37), 6 in a second run | 10 (13 to 14) |

Peak characters against each other with their pets, 40 duels each (`peakchar -duel`), the first name always on the attacking side:

| | Old formula: first won, rounds (middle) | New formula between players too, not used |
|---|---|---|
| ChienBinh, XaThu | 31, 1 to 24 (6) | 40, 1 to 4 (1) |
| ChienBinh, DanhY | 30, 2 to 75 (12) | 38, 1 to 5 (2) |
| XaThu, DanhY | 17, 2 to 86 (17) | 34, 2 to 7 (4) |

The new formula made duels between strong players very short, so it was left out there. Measured again with the final code: 29, 25 and 15 of 40 won by the first, middle 6, 11 and 20 rounds, like before. The sides were not swapped. Limiting it to monsters was not Phan's own choice; Phan was told and can widen it.

### Life was lost at sign-in, fixed 25 December

Loading a character cut its current life, mana and energy to the maximum without gear and features (4,161 instead of 3.39 million for PeakChienBinh) and the next save kept that. Loading now leaves them as stored; battle, the H5 state and the sign-in data limit them by the maximum with gear. Revive with an item, revive at the safe point and the world boss start also use the maximum with gear (`item.Service.EffectiveMax`). Checked with unit tests, not yet on the running server. A character already cut stays low until it is healed once.

### Bosses use their skills, 25 December

The table above is from before. New results, sources and open points: `docs/memory/boss-skills.md`. Floor 11 is no longer won by the three together; its skill list is inferred.

## Next

1. Not tried: the same fights through the game client.
