# Real souls (Chân Hồn Thần Thú, "PRS")

- State: `player.character_stat_features`, key `prs`. Service `internal/application/prs/`, stats `statfeature/pet_real_soul.go`.
- Stats go to the battle pet only (panel text). Every tree level up to the reached one adds up, and so does every active form. Before 2026-12-24 the stat code read the wrong keys and gave nothing.
- Fragment exchange: three different fragments give one random fragment; the quick button repeats it.
- Collecting: a free collect spends one Lộ Thu Thập, or one of five free ones a day. Paid 148 gold once, 888 for six with at least one fragment. A miss gives stones (free) or crystals (paid).
- Guesses: 15% fragment chance, 60 stones / 60 crystals per miss, even draw between the ten fragments, five free ones a day.
- Not done: other players do not see the changed form of the pet (`prsUseId` in the scene is always 0).
