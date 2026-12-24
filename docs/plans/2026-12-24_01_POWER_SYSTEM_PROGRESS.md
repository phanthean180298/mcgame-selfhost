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

## Checked, no difference found

Maker set percents, mount, pet talents, real soul, practice tables, medal scale, war sprite battle multiplier.

## Left to check

- Gear: stars, sublimation, gems, feathers, wings, magic weapon, spirit lock, suits, active set; pet gear and pet suits.
- Heiyaoshi, Mật Bảo, imprint totals, stone seal, monster heart (Ma Tâm), titles, dress, decoration holes, runes, guild skills, buffs, fairy, class rank.
- Pets: soul, stones, guard, aptitude, fusion, star growth, evolution and Vũ Hóa.
- Pet bonuses are still rounded to whole numbers for critical, combo, counter and death immunity.
- Pet property 14 is written to `finalPraDef`. It has to move to `finalDefy`, but only after the damage formula reads it (see below).
- `namedFeatureProps` sends 41/42 (client: life steal, mana steal) to the final damage cut.

## Waiting for the battle code (pet thread owns `internal/domain/combat` and `internal/application/combat`)

- `damage.go` uses 59/60 (final damage cut) of the attacker as penetration and never reads 14 (XPN).
- Death immunity (34) and its counter (72) are only read when `COMBAT_PERMILLE_V2=1`.
- Fractions are cut when stats are copied into the battle.
- Unconfirmed: the battle pet is read without refreshing its feature bonuses.
- Boss fights wait for that work. Any fight before it does not count.

## No original data (Phan decides)

- Chance of x2 and x3 contract exp: the client says it exists, no odds. The server never doubles.
- Reborn (chuyển sinh): the quest chain needs level 200 in the data while the level cap is 160, so nobody can reach it. The client shows no direct stat for it; it opens practice array levels, skills and quests.
- Coefficients that turn the five attributes into attack, HP and so on: server-made.

## Next

1. Rest of "Left to check".
2. Finish `cmd/peakchar`, make 3 characters on `peak1` to `peak3`, compare their sheets.
3. Ask Phan before restarting the server, then about 12 fights: Mehdi, Rada, Hành Lang 11.
