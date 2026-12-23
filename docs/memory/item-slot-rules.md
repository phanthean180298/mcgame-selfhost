# Item slot and count rules

- Worn slot = template `position` - 1 (1 helmet, 3 weapon, 8 necklace, 9 ring and so on, 1 to 22). The old code took position 8 for a ring and let a player wear two necklaces.
- `internal/application/item/wear.go` checks slot, level and profession. Items enter and leave worn slots only through `EquipItem` and `UnequipItem`; dragging (`moveItem`, `moveItemNum`) cannot.
- Splitting a stack or using several items needs a count above 0. A negative count used to create items.
- `pmStarExchage` only swaps the star stones 3316 to 3327. It used to turn any item into any other item.
- The database refuses negative stacks and negative wallet balances (migration `no_negative_items_or_money`).
