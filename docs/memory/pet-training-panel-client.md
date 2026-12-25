# Pet training panel "Luyện pet": what each button sends and expects

Read on 25 Dec 2026 from the original client, for the new panel in `client-web/`. Sources: `PetFuncPanel.as`, `PetAdvancedPanel.as`, `PetManagerPanel.as` in `docs/client/view/view/compDragable/`, and the compiled program for `CallBack`. Server side: `handlers/item/pet_workshop.go`, `pet_illusion.go`, `dye.go`, `handlers/pet/skill_book.go`. Rules and the earlier audit: `pet-system.md`. Nothing here was tried in a running game.

Ids are the pet id and the slot id of the bag item. An answer of `null` means refused; the reason comes in `onMidNote`.

| Tab, button | Sends | Expects |
| --- | --- | --- |
| Cường Hóa | `petStar(pet, pill, blessing or null)` | `{petId, starNum, growRateAdd, starSlotId, num, starSafeNum, flag}` |
| Cường Hóa with Nội Đơn Phụng Hoàng | `petStarClear(pet, pill)` | `{msg, flag, petId, starNum, growRateAdd, starSlotId, num}` |
| Dung Hợp | `petJoin(main, p1, p2, p3, p4)` | `{flag, pid, grow}`; `flag` false shows "Dung hợp thất bại!" |
| Dung hợp cao cấp | `seniorPetJoin([main, 4 to 10 blue or 4 to 16 purple])` | same; needs Nội Đơn Tinh Linh: 1 in all for blue, 2 a material for purple |
| Tẩy Luyện | `petXsd(pet, pill)` | `{p, t, type, num, i, n, f, aptHigh, before, after}` |
| Phục Sinh | `petPzXsd(pet, pill)` | `{p, t: "growRate", num, i, n, f, before, after}` |
| Tẩy Điểm (divine pets) | `petXd(pet, pill)` | `{f, pet: {attStrength, attAgility, attStamina, attIntelligence, attEnergy, attLastPoint}}` |
| Kỹ Năng | `petBook(pet, book)` | `{f: 1, 2 or 3, rf, n}`; without `n` the book slot is emptied on screen |
| Ảo hóa | `petEat(main, material, stone or 0, stones 0 to 5, aptitude 1 to 5, md5 of the store password)` | `{msg, costItem, costPet, succ, isHint, petId, aptType, value}` |
| Ảo hóa, keep | `ensurePetEat(pet)` | `{msg, succ, propName, value, petId}` |
| Nguyên Tố | `elementPet(pet, element 1 to 6)` | `{petId, element}`; costs 10% of `BASIC_GET_MONEY[level]` |

Client only: Túi đồ, Cửa hàng, the colour filters, Làm mới.

After a result the panel changes `petList` itself, then asks `gdc(39, pet id)`. The server answers from the database, which may be a moment behind; the client only uses the growth of that answer, for the colour of the main fusion slot. Refreshed values come with `onRefreshPetProp({id, s})` and `onUpdatePet(id, key, value)`.

## Faults found and fixed

1. The VIP bonus of a purple fusion was the VIP level, at most 7. It now comes from VIP right 6 of the original table: 0 for VIP 1 and 2, then 1 to 7% for VIP 3 to 9, as the panel shows. Senior fusion has no VIP bonus.
2. A failed fusion with a locked material locked the main pet. The original text (`PETFUNCPANEL_S[28]`) locks only a successful one. The client is now told with `onUpdatePet(id, "binded", 1)`; before, the lock showed after signing in again.
3. `petDelSkill` (pet details) without Thuốc Tẩy Kỹ Năng Pet refused in silence; it now says what is missing.
4. Nguyên Tố did nothing, in silence, when the pet already had the chosen element; it now says so.
5. Handbook contract (`PetEvolutionPanel`): one try without enough stones and without "tự mua" now sends `onEnsureBuyContract(gold)`. The client asks "Để tăng cần {money} vàng", and yes sends `ensureBuyContractPet(type)`. Ten tries still answer with a note.
6. Quy Nguyên Đơn (Thần Thú) was used up on a divine pet with no point given out. It is now refused with a note.

## Pet pills (type 507), checked 25 Dec 2026

- Star pills add `proplNum / 100` growth a star, as the original tooltip shows (`TipItem`, `TIPITEM_S[7]`); this is no longer an estimate: Phi Điểu 0.02, Bách Luyện 0.05, Liệt Hỏa 0.06, Băng Thú 0.07, Tinh Quái 0.08, Nhiên Thiêu 0.09, Long Tâm 0.10, Tinh Thụ 0.11, Tử Cầm 0.12, Huyền Thú 0.13.
- Nội Đơn Tinh Linh: 1 in all for a blue main pet, 2 for each material of a purple one (`PetAdvancedPanel.updateState`), not 1 for each blue material.
- `handlers/item/pet_pills_test.go` puts every one of these pills, and Phụng Hoàng, Chúc Phúc, Quy Nguyên Đơn and Phẩm Chất Hồi Đơn, through its call.
- Tried on the main server (8f8e46a4) on 25 Dec 2026 with a bot on client1's character Mai (99): all 15 right, still saved after signing in again. A locked Bách Luyện locked a free pet; free pills left it free. Not seen there: a purple senior fusion that succeeds. Not tried: Tẩy Tủy Đan, and the Flash panel itself. Test pets left on Mai: 1920 to 1924 and 1929.

## Checked, not a fault

- Lucky stones have no cap of 5 on the server, but it takes only as many as reach 100%, which is never more than 5.
- The client defines `MAX_PET_COUNT` = 30 and never uses it. 180 (10 bag pages of 18) stays.
- `onUPP` stores every key the player object declares, so `activePetObject` arrives (read in the compiled `CallBack`).

## Settled by Phan

`PETFUNCPANEL_S[28]` also asks that fusion pets have the same element. The panel does not check it. Phan decided on 25 Dec 2026: different elements stay allowed, do not block them.

Locked items and pets: settled by Phan, see `pet-lock-rule.md`.
