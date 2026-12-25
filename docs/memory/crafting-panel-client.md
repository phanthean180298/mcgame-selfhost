# Crafting panel "Tạo": what each button sends and expects

Read on 25 Dec 2026 from the original client, for the new panel in `client-web/`. Sources: `docs/client/view/view/compDragable/EquiptFuncPanel.as`, and the compiled program for `EquipFunc` (tab Cải tạo) and `CallBack`, which the decompiler left empty. Server side: `handlers/item`, `handlers/magicweapon`. Rules: `crafting-system.md`, `equipment-modifications.md`, `magic-weapon.md`. Nothing here was tried in a running game.

Ids are slot ids of the bag item (`slotData.id`) unless stated. "Item object" is the flat item DTO. An answer of `null` means refused.

## Trang bị

| Button | Sends | Expects |
| --- | --- | --- |
| Tree, Chọn nghề | nothing, filters `TBL_EQUIPT_TEMPLATE` | |
| Tự đặt ng.liệu | nothing, fills the three slots from the bag | |
| (materials changed) | `getMakeColor({1:{tempBagFlag,idx},2,3}, templateId)` | `{canMake, colorPerList:{makePer1..4}, flag}`; `flag` 1 shows "chỉ trang bị cấp 61 trở lên" |
| Chế | `newMake(same materials, templateId)` | `{flag}`; must never be null. The item comes with `onAddCharactorSlot` |

`idx` is the place in the temporary bag when `tempBagFlag` is true, else the item id.

## Cải tạo

| Button | Sends | Expects |
| --- | --- | --- |
| Thăng tinh: Thăng | `starOne(stones, gear, stone)` | `{equSlotId, starSlotId, num, starNum, flag}`; before it `getStarNum(gear)` gives a number |
| Thăng tinh: Tự thăng | `starAll(stones, gear, highestStar, stone)` | same |
| Khảm | `jewelSet(gear, {place:{idx,tempBagFlag}})` | number of gems set; before it `getJewelData` gives `{holeNum, t1..}` |
| Tháo | `jewelDel(gear, place)` | true or false |
| Đục lỗ | `holeDig(diamond, gear)` | `{diamondSlotId, equSlotId, num, flag}`; before it `getHoleNum(gear)` gives `{flag, holeNum}` |
| Thăng cấp | `changeLevel(gear, {i1,i2,i3: {idx,flag}})` | `{f, e: old id, i: new id, n: item object, sid}` |
| Đổi chất lượng | `changePrefix(gear, {i1,i2,i3})`, then `sureChangePrefix(1 or -1)` | `{f, equIns, oldEquIns, i, sid}`, then `{f, e, i, n: item object}` |
| Chữ ký | `changeName(gear, material, tempBagFlag)` | `{f, ii, n}` |
| Đổi ng.tố | `changeElement(gear, material, tempBagFlag)`, then `sureChangeElement(1 or -1)` | `{f, ii, n, e, b}`, then `{f: "true" or "false", e}` |
| Đổi l.hồn | `changeSoul(gear, stone, 1 full or 2 part)`, then `sureChangeSoul` | `{f, ii, n, type, ap, apn, apro, apropnum}`, then `{f: "true", activeProp, activePropNum}` |
| Đổi khóa | `changeBind(gear, material, tempBagFlag)`, then `sureChangeBind` | `{f, ii, n, b1, b11, b2, b12, mainProp1, mainProp2}`, then `{f: "sure", b1, b2}` |
| Phân giải | `equResolve(gear, md5 of the store password)` | true or null |
| Thăng hoa | `sublimeEquip(gear, dust, autoBuy)` | `{itemId, flagStr, num}` |
| Đổi khắc chế | `restrainEquip(gear, dust or null, element, autoBuy)` | same; to buy the dust the server calls `validateRestrain(gear, element)` and the client answers `onValidateRestrain(gear, element)` |

## Ng.liệu and Bảo thạch

| Button | Sends | Expects |
| --- | --- | --- |
| Hợp, Hợp hết | `materialMixOne` / `materialMixAll(pieces 2..5, idx or id, tempBagFlag)` | `{slotId, num, flag, finalNum}` |
| Thăng, Thăng hết | `jewelUpdateOne` / `jewelUpdateAll(pieces, id, tempBagFlag)` | same |

The shown rate is computed by the client: 20% a piece, 6% a piece for purple plus VIP right 8.

## Thần khí

| Button | Sends | Expects |
| --- | --- | --- |
| Thăng cấp | `mWeaponUpgrade(weapon)`; first `getSpiritRequire` gives `{value}` | `{succ, level, color, require}` or `{succ:false, failType 1..3, msg}` |
| Phân giải | `magicWeaponResolve(weapon, md5, 0)` | `{succ, type, giid, stackNum, temp_quality}` |
| Phân giải túi thần khí phụ | `magicWeaponResolve(bags, md5, 1)` | same |
| Tẩy | `succinctMW(item id, [lock0..2], autoBuy)`; first `showMWInfo` gives `{flag:{succ0..2}}` | `{newPro:{succ0..2}, lockArr}` |
| Lưu | `onSureSuccinctMW(1 or -1)` | `{f, flag:{succ0..2}}` |
| Tẩy H.Loạt | opens the VIP panel, `succinctMWByVip(id, locks, autoBuy)` | callback `showVipSuccinctPanel({eid, oldPro, resultArr:{vip0..}})` |
| Kích hoạt | `activateMWPro(item id, index)` | `{index, flag:{propType, propVal}}`, or `{f:true}` when the order is wrong |
| Sửa | `magicWeaponRepair(weapon, blue stone)` | `{succ, num}` |
| T.thiết (skill) | `magicWeaponResetSkill(weapon, red stone, position)`; first `getMWSkills` gives `{position: skillId}` | `{succ, num, sid}` |
| Chuyển | `MWTrans(from, to, stone, md5)` | `{succ, msg, num}` |
| Tái lập (properties) | `magicWeaponResetProp(weapon, stone)`; first `queryMWResetPropMax` gives `{succ, maxMainPropNum1, 2}` | `{succ, num}` and callback `onMagicWeaponResetProp`; yes sends `applyMWResetProp()`, answered by callback `updateMWResetView({itemId, mainPropNum1, mainPropNum2})` |
| Tăng vòng | `magicWeaponStage(weapon, crystal)` | `{msg, update, itemId, flagStr, propNum1, propNum2, num}` |

## T.bị pet

| Button | Sends | Expects |
| --- | --- | --- |
| Thăng tinh | `starOne`, `starAll` as in Cải tạo | same |
| Thăng cấp | `petEquLevelUp(gear, item)` | `{flag, i, sid, tid, num, next}` or `{flag:false, msg, num}` |
| Đổi màu | `petEquModColor(gear, item)` | `{flag, i, sid, c, num}`; here `num` is the count used, not the count left |
| Đổi khóa | `petEquModBind(gear, item)`, then `surepetEquModBind(1 or -1)` | as `changeBind` |
| Đổi chất lượng | `petEquModPre(gear, item)`, then `surePetEquModPre(1 or -1)` | `{f, i, ii, n, oldIns, newIns}`, then `{f: "sure", n: item object}` |
| Th.hoa TB Pet, Đổi khắc chế | `sublimePetEquip`, `restrainPetEquip`, callback `validateRestrainPet`, then `onValidateRestrainPet` | as in Cải tạo |

## Faults found (25 Dec 2026)

1. `updateMWResetView` is sent with `itemId` only (`handlers/magicweapon/resetprop.go`): after "Tái lập" is accepted, the current numbers show 0 until the weapon is put in again. The saved numbers are right.
2. `validateRestrain` and `validateRestrainPet` are sent with three values, but the client functions take two (`handlers/item/sublimation.go`). A real Flash player refuses such a call, so the question to buy Bụi Ma Pháp for 5 gold would not open; the H5 demo runs on JavaScript, which should ignore the extra value.
3. `starAll` answers null when the gear already has the chosen highest star (`handlers/item/star.go`). The client then leaves both star buttons grey until another item is put in. Applies to player and pet gear.
4. "Tự mua" of Bụi Vô Hạn does nothing: `onValidateSublime` and `onValidateSublimePet` have no handler, because no source gives the price.
5. Repairing a magic weapon never has anything to do, because no durability is lost (Phan's decision). The server refuses without a message and keeps the stone.
6. `resolveBags` (`application/magicweapon/resolve.go`) deletes the bags before the stones are added; if adding fails, the bags are lost.
