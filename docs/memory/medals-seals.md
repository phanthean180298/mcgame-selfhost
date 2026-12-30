# Medals, seals, socket gems, final damage cut

- **Medals (Ấn Chương)**: `statfeature/medal_bonus.go`. Places 2001-2005 help the character, 1001-1005 the battle pet; value is `prop_val`/100, `preflag` 1 means percent. The engraving is not worn: it wakes when the five worn medals match the `join_tid` of the 1006 / 2006 row, at the level of the lowest one (`application/medal/combine.go`). Raising from a stack raises one medal.
- **Seals (Ấn Thạch)**: `statfeature/stoneseal_bonus.go`, called from `application/item/equip_stats.go`. The seal gives its own property unless it equals the socketed gem's, plus the add block /10000. The add values are summed over all holes before rounding, and chain and counter keep their fraction (`FinalCombo` and `FinalCounter` are fractions, as the detail panel shows two decimals). Only gems (type 503) are accepted.
- **Socket gems**: `domain/character/gem_stats.go` is the one table from gem property to stat. 3 is Stamina, not HP. Luck, fire and ice gems have no server stat.
- **Ma Pháp Bí Trận**: pet tracks help the battle pet (`PracticeBonuses`).
- **"Giảm sát thương cuối"** is `finalPraDef` / `finalPraMagDef` and lowers damage taken (`PropFinalPhysDmgDown`, `PropFinalMagDmgDown`). Armor bypass is only `finalDefy` (`PropDefy`, `PropMagDefy`). Do not swap them again.

## Stone seal panel

- Opening a hole with dust also takes one diamond (item 16) whose colour follows the number of filled holes: 0, 0, 1, 1, 2, 2, 3, 3, 4, 4. Another colour or another diamond is refused before anything is paid.
- A gem that was bound when it was placed comes back bound. The flag is kept in the state row under `bound`, beside `stone`; the client never gets it. Gems placed before this change come back unbound.
- A gem whose placing cannot be saved goes back to the bag.
