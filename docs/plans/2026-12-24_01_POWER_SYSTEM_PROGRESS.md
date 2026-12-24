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

## Checked, no difference found

Maker set percents, mount, pet talents, real soul, practice tables, medal scale, war sprite battle multiplier.
Gear stars, side lines, gems, feathers, magic weapon growth, active sets, sublimation, pet suits, Ma Tâm, dress and decoration places, Mật Bảo, imprint, stone seal, pet soul and pet stones, fairy, Heiyaoshi totals, class rank (gives no stats), pet aptitude, star growth and Vũ Hóa, carve (counts only in pet arena and training room).

## Left to check

- Pet property 14 is written to `finalPraDef`. It has to move to `finalDefy`, but only after the damage formula reads it (see below).
- `namedFeatureProps` sends 41/42 (client: life steal, mana steal) to the final damage cut.

## Waiting for the battle code (pet thread owns `internal/domain/combat` and `internal/application/combat`)

- `damage.go` uses 59/60 (final damage cut) of the attacker as penetration and never reads 14 (XPN).
- Death immunity (34) and its counter (72) are only read when `COMBAT_PERMILLE_V2=1`.
- Fractions are cut when stats are copied into the battle.
- Unconfirmed: the battle pet is read without refreshing its feature bonuses.
- Boss fights wait for that work. Any fight before it does not count.

## No original data (Phan decides)

- HP of Dịch Cân Kinh and Hữu Dưỡng Thuật (level 6 to 10) and Kết Giới Tà Năng: the text says "a certain amount". None is given.
- Phong Thần Bạo Nộ (2611 to 2613): BOSS family skill with no book in the data. The BOSS family books list no skills.
- Titles: all 472 rows have an empty buff, so a title gives no stats.
- Highest values of the Kỳ Linh lines are guesses. The client text also says no more than two Kỳ Linh pieces worn, which does not fit its bonus for twelve.
- Whether stars raise the locked line too: the tip does not say, taken as no.
- Chance of x2 and x3 contract exp: the client says it exists, no odds. The server never doubles.
- Reborn (chuyển sinh): the quest chain needs level 200 in the data while the level cap is 160, so nobody can reach it. The client shows no direct stat for it; it opens practice array levels, skills and quests.
- Coefficients that turn the five attributes into attack, HP and so on: server-made.

## Next

1. Rest of "Left to check".
2. Finish `cmd/peakchar`, make 3 characters on `peak1` to `peak3`, compare their sheets.
3. Ask Phan before restarting the server, then about 12 fights: Mehdi, Rada, Hành Lang 11.
