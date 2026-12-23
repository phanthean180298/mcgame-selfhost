# Soul gems (Mệnh Hồn)

Opens at level 80 for the character and for the pet. Code: `internal/application/soul`, handlers in
`internal/presentation/rtmp/handlers/soul`, pet stats in `internal/application/statfeature/pet_soul.go`.

## Balances

`soulPnt` (Pha Lê), `soulChip` (Mảnh Vỡ) and `soulExp` are three separate balances, stored in
`player.character_currencies` with type ids 242, 243, 244. They used to be lost at sign-out, and chips
and crystals used to share one field. `trainSoulExp` is another feature.

## Gem rows

Every gem level is its own row in `data_tbl_pet_soul`; the next level is id + 1, up to level 10.
`exp` is what a fresh gem is worth, `up_exp` is the cost to the next level. Rows with type 1 are only for
the chip exchange.

## Calls

| Call | Rule |
|---|---|
| `preySoul(index, fast, gold)` | Level 80. Crystal 1 is always lit, others only when the last draw lit them. Fast and gold draws need VIP. A gold draw costs 200 gold. |
| `soulLevelUp(slot[, petId])` | Pays `up_exp` minus what the gem holds, moves the gem to the next row. |
| `putInToExp(slot, share)` | `share` is 0 to 1 of what the gem can still take. |
| `transformExp`, `transformExpInPanel` | One gem, or `(n, true)` for every unlocked gem below color n. Bulk needs VIP, up to blue needs VIP 5. |
| `moveSoul(from, to, petId)` | Pet slots are sent as slot + 100. The pet must belong to the player, the slot must be open, one pet cannot hold two gems of a kind. |

Pet slots open at pet level 80 (five), 100, 120 and 140. The second row is bought with soul exp.

## Estimates

- Chance for the next crystal to light: 50, 40, 30, 20 percent.
- Each crystal draws evenly from the gems of its color.
- Dissolving returns everything that was poured in.
- Resist pierce (61) is divided by 100, to match its own description.

Debuff hit (32) and debuff resist (70) are stored on the pet, but nothing in battle reads them yet.
