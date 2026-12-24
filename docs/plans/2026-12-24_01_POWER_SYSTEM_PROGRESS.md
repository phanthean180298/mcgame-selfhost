# Power system check: progress

Read `2026-12-24_POWER_SYSTEM_HANDOFF.md` first (accounts, template ids, state shapes, caps).
Rule: numbers come from the client or the data tables. Anything else is listed under "No original data" for Phan.
"Checked" below means compared by reading the client code and tables. No fight has been run yet.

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

`cmd/peakchar` deletes and rebuilds one level 160 character on each of `peak1` to `peak3` (`-build`), prints their sheets (no flag), or shows what each feature adds (`-parts`). The server code computes the stats; the tool only writes levels, items and feature states. It needs the `HOST_RUN_ENV` variables of the Makefile and the accounts must be signed out.

`-parts` changes one feature at a time in the database (about 100 for each character: gear, magic weapons, wings, passives, features, pet), prints every number that moves and puts it back; about 70 seconds. Every one moves a number, except Phóng Thích Năng Lượng, Suy Tiến Trang Trí, Suy Yếu Linh Hồn and Phong Thần Bạo Nộ, which only work in battle. Let it finish: do not pipe it into `head`. If it is cut off, run `-build` again.

Sheets with 10 star gear, awakening 77 and the right gems, 25 December:

| | HP | attack | magic | defence | speed |
|---|---|---|---|---|---|
| PeakChienBinh, Lôi Lân Ảnh | 3,394,738 | 734,737 | 421,231 | 1,416,530 | 143,360 |
| PeakXaThu, Momo | 2,603,712 | 682,073 | 537,500 | 998,218 | 145,319 |
| PeakDanhY, Đại Thánh | 2,655,918 | 488,573 | 644,354 | 1,024,449 | 143,300 |

Earlier builds differed because the crafting roll swapped the HP and speed lines of the main magic weapon. The tool now writes those lines from the template.

Not checked yet:

- The sheets were printed before the critical damage fix; run `-build` again.
- Phong Thần Bạo Nộ on the pet of PeakDanhY is set by hand, because no book teaches it.
- The maker set and the shining set look at gear places 0 to 10. Place 11 is also worn but not looked at; the client does not say whether it should be.
- The admin page writes the awakening level on the character, where it is not saved.
- Left out: Kỳ Linh (guessed maxima), titles, VIP daily buff, growth from star pills.

## Next

1. 25 December 03:17: Postgres refuses connections because macOS denies Colima the Documents folder. Phan was asked to allow a restart of Colima and the main server; nothing may be restarted before that.
2. When the server runs a build with the shining set commit or later: about 12 fights, each character alone and then all three together, against Mehdi, Rada and Hành Lang 11. The coordinator says when.
3. Report to Phan in Vietnamese: stats, win or loss, rounds, pets and skills, each feature right, wrong or without original data.
