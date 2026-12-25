# Locked and free pets: what spending does

Phan's rule, 25 Dec 2026: a free pet stays free only while everything spent on it is free. A locked item, or Kim Phiếu, is accepted and locks the pet. If every pet and item in a fusion is free, the result is free.

The one check is `Pet.LockBySpending(lockedSpent)` (`internal/domain/pet/spending.go`). Any new path that spends something on a pet must call it before the save, then `rtmputils.SendPetLocked`, which sends `onUpdatePet(id, "binded", 1)` and a message.

| Path | Call | What locks the pet |
| --- | --- | --- |
| Star strengthening | `petStar` | a locked pill or blessing pill, whether the try wins or fails |
| Clearing stars | `petStarClear` | a locked pill |
| Fusion | `petJoin`, `seniorPetJoin` | a locked material pet or locked Nội Đơn Tinh Linh, only when the fusion succeeds |
| Skill book | `petBook` | a locked book |
| Skill upgrade | `petUpSkill` | any locked upgrade item |
| Skill removal | `petDelSkill` | a locked Thuốc Tẩy Kỹ Năng Pet |
| Skill place | `petOpenSkill` | Kim Phiếu (`goldBind`); gold does not |
| Pet book (type 506, gives a pet) | `useItem` | a locked book: the new pet is locked from the start (`ContractLockedPets`) |
| Item used on a pet (type 507) | `useItem` | a locked item |

- Items taken by template (upgrade, removal, Tinh Linh) go through `OrderForPet`: a free pet uses free items when they cover the whole price, otherwise locked ones first. A locked pet uses locked ones first.
- Skill places: a free pet of a player who chose to pay with gold is never paid for with Kim Phiếu; the call is refused when the gold is short. Otherwise Kim Phiếu goes first, as before.
- Only locked pets can use these at all, so no check is needed: aptitude and growth wash, point reset, illusion, evolution, feather, dye. A pet sent into battle is locked, so battle medicine is no case either.
- Not covered: silver (Nguyên Tố), and gear and gear stones, which can be taken off again.

## Changed from before

- `petStar` refused a locked pill on a free pet, as `PETFUNCPANEL_S[25]` says. Phan's rule replaces that text.
- `petDelSkill` refused free pets. The client has no such check or text.

## Open

- Bags and gift boxes that hold a pet (`pet_bags.go`, `effect_award.go`, `effect_quest_item.go`) still ignore the lock of the bag.
- Pets cannot be traded between players yet. When that is built, it must refuse locked pets (`LEVELSLOT_S[0]`, `ITEMSLOTMAIL_S[0]`, `ITEMSLOTAUCTION_S[0]`).
