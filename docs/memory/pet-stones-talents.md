# Pet stones (Tụ Linh Bảo Thạch) and pet talents (Thiên Phú Pet)

## Pet stones
- Stones set in pet equipment live on the item: property `flag3`, text `{"slot":[stoneId,0,skillId]}` (`internal/domain/item/pet_stones.go`). They follow the item through level-ups and colour rolls. The bag is feature state `pet_stone`.
- Rules: slots 1–6, slot 1 only energy stones, one stone per property on each piece, only pet equipment the player owns.
- Skill draw on an energy stone: passive (500) from skills 60901–60938, active (1000) from pet skills that name a stronger version in `ex_stone_sid`. Every skill is equally likely: a guess. A stone from a stack is split off first.
- Absorbing takes five level 5 stones of any kind; the first one decides the energy stone.
- Stats: each stone adds its property to the pet. A passive skill adds its buff's values. An active skill swaps the learned skill for the stronger version in battle (`Pet.StoneSkill`).

## Pet talents
- State belongs to the character (`pet_talent`: `tal`, `inTal`, `b`); only the battle pet gets the bonuses (a guess, same as the handbook).
- Slots 10 and 11 are sockets and must be opened first: slot 10 needs 20 levels in slots 1–4, slot 11 needs 35 in slots 1–9. A stone's level and colour cannot be above the socket's.
- Fusing needs five stones of one colour and level; the line is random, or the first stone's line with Định Hướng Phù (item 4181: 1/3/15/50 by level).
- Values are stored ×100. Stone energy adds 2/4/6/8/10% at 100/200/400/700/850.

## Bags of stones
- `internal/application/item/effect_pet_stones.go` works out the stone from the item id. Choice bags (6028, 6667, 4597, 5916, 5917, 5865, 6671, 5863, 4998) are not opened yet.

## Replies
- A refused action returns no result and pushes `onSystemMidMsgOrNote`, so the panel never shows a false success.
