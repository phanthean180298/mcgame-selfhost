# Pet System

## Overview

Properties: petList, activePetObject, contractPet, evolutionPetObject, petMaxNum. Auto-battle settings: bs2/4/6/8/10 (skill/item assignments), p6/7/8/9 (HP/MP thresholds). Auto-battle logic checks thresholds before choosing heal, defense, or attack.

## Pet Leveling

Pet leveling now follows the Flash client `GamePredef.PET_LEVEL_EXP` table instead of the old quadratic formula. Server-side pet `Experience` remains the in-level remainder, while client-facing pet `exp` callbacks/DTOs add the cumulative base from `PetLogic.lvToExp(level)` so Flash progress and level-up thresholds stay aligned.

## Pet Attribute Points

Pet attribute-point flow now mirrors the character path: each pet level grants `5` distributable points, `Pet.RecalculateStats()` mirrors the remaining pool into `property.lastPoint`, and `changePetProperty(petId, {addStrength, addAgility, addStamina, addIntelligence, addEnergy})` spends those points into `Apt*Ex` plus `onUpdatePet`/`onRefreshPetProp` callbacks for the Flash pet panel.

## Pet Life Meter

Pet `life` is now a persisted battle-condition meter on `player.character_pets.life`, not an HP-derived display field. New pets start at `10000`, battles drain `10` from each owner-side pet participant on battle end, zero-life pets cannot enter battle or be swapped in, rest/follow states still work at zero life, and pet functional items restore this stored meter back up to the `10000` cap via `onUpdatePet(..., "life", ...)`.

## Pet Cache Read Order

`internal/infrastructure/cache/cached_pet_repo.go` must prefer `activeSessions` over `coldLoader` for pet reads (`FindByCharacterID`, `FindFollowingPet`, `Count`) and for `ClearFollowing`.

Reason: pet cold cache can be stale relative to the active session. If cold data is checked first, two visible bugs appear:

- `getFinalPraDefPet` / `finalPraMagDefPet` can fail with `following pet not found` even right after `onRefreshPetProp` shows `state:1`
- `initViewPetMngP` can return an old or empty pet list after relogin or after in-session pet changes

`CachedPetRepository.Save` and `Delete` should also keep cold pet cache in sync when possible so Redis cold data does not lag behind hot session state.

`initViewPetMngP` must return wrapped pet DTOs from `Pet.ToDTO()` and the top-level payload must be keyed by pet ID, not a positional slice. The Flash `PetManagerPanel.onInitViewPetMngP()` expects `pet.data`, flattens it client-side, then stores the result in `_core.player.petList` and later indexes that structure by `petId` in callbacks like `onUpdatePet` and `onRefreshPetProp`. Returning flattened `petDTOData()` breaks `_local_2.data.tid`, and returning a slice breaks `_core.player.petList[petId]`, so list display may work while pet callbacks silently miss.

## Pet Client State Contract

Flash pet UI does not treat `state` as the same thing as server-side `is_following`.

- `PetManagerPanel` and `MAIN_PET` read root `pet.state`, not just `pet.property.state`
- `state=1` is the active/battle pet shown in `MAIN_PET`
- `state=2` is the follow icon path in the pet list
- `state=3` is resting

Because of that, server DTOs must emit `state` at the root level and also keep `property.state` populated for refresh flows like `onRefreshPetProp`.

`PetPanel` also reads `pet.property.aptStrength`, `aptAgility`, `aptStamina`, `aptIntelligence`, and `aptEnergy` when building tooltip/final aptitude displays. Those aptitude keys need to be present in the property block, not only at the root DTO level.

`changePetState` only controls the active battle pet (`state=1`). It must not change `is_following` or send scene follow callbacks. Visible follow pets still belong to `startPetFollow` / `cancelPetFollow`, while combat setup and pet EXP rewards must resolve the battle pet from the pet list entry with `state=1`.

`initViewPetMngP` and `changePetState` should both refresh `creatureData` through `onUpdatePet(petId, "creatureData", data)` for every pet that needs panel rendering. `PetManagerPanel.updateView()` only sets `_core.battlePet` when both `state == 1` and `creatureData` are present.

## Pet Slot Opening Contract

`petOpenSlot` is a bag/pet-panel flow, not a responder-driven panel RPC. The Flash client calls `_core.remote.petOpenSlot()` directly and expects state changes through callbacks.

- Slot price is sourced client-side from `getTemplateData(29, 326).gold`, which is currently `20`
- Currency behavior is `goldBind` first, then `gold`
- `BagPanel` only blocks the call when `gold` would be needed but `gold` is still locked
- The required callbacks are `onMinusMoney(playerId, moneyType, cost, currentNum)` and `onUPP({petMaxNum: newSlotCount})`
- `CallBack.onUPP` already refreshes both the pet manager panel and the bag pet tab when `petMaxNum` changes
- The cap is `domainpet.MaxPets` (720 since the bag of client-web has more pages). The original UI shows 180, because `GamePredef.MAX_PET_PER_PAGE = 18` and the bag exposes 10 pet pages

### Many places at once (client-web, 2026-12-30)

- A press on a closed place in the bag opens every place up to that one, as Phan asked. Calls of our own: `petPlaces` answers `{open, most, books, price}`, `openPetPlaces(from, to, books, cost, "goldBind" | "gold")` opens them.
- One book 326 for a place. Books in the bag go first (bound ones before others, not those in the bank), each missing one costs the gold in the row of item 326 (20, the price of the original), from one purse.
- The server refuses when `from`, `books` or `cost` is no longer true, so the same request sent twice pays once. Books, wallet and places change under one lock in `cache/pet_places.go`, and the save after the call stores them in one transaction.
- The bag draws its places again when `petMaxNum` or `bagSlotNum` changes.

## Pet Follow Scene Contract

Visible follow-pet rendering is scene-driven, not responder-driven.

- `startPetFollow` responder only updates `_core.showPetId` in `PetManagerPanel`
- the actual pet sprite in the map is controlled by scene callbacks
- `cancelPetFollow` must send `onCancelPet(ownerCid)`
- `startPetFollow` must send `onCancelPet(ownerCid)` first, then `onCreatePet({cid: ownerCid, petData})`

The key for `onCancelPet` is the character id of the pet owner, because `ViewManager.addP()` stores pets by `_arg_1.cid`.

`petData` for `onCreatePet` must be a flat scene object compatible with `Core.createPet()`, not the wrapped panel DTO from `Pet.ToDTO()`. A dedicated scene DTO should include at minimum:

- pet identity: `id`, `cid`, `tid`, `name`, `level`
- combat bars: `currentHp`, `currentMp`, `hpMax`, `mpMax`, `life`
- appearance: `resCode`, `iconCode`, `colorCode`, `element`
- follow stats: `property`

Login and scene-enter payloads also need `showPetObj` when `showPetId > 0`; sending only `showPetId` is not enough for client rendering after relogin or when another player enters the room.

## Pet Skill Slot Opening Contract

`petOpenSkill` is a direct pet-panel RPC. The Flash client calls `_core.remote.petOpenSkill(petId, index)` and expects callback-driven updates instead of a responder payload.

- only `skill6..skill15` are paid unlock slots
- `skill1..skill5` are the default open slots and should normalize to `0`
- slot state meanings are `-1` = locked, `0` = open but empty, `>0` = learned skill template id
- base open costs by slot are `10, 20, 40, 70, 110, 160, 220, 290, 370, 460`
- the client multiplies those base costs by pet quality through `GamePredef.GOLD_PET_SKILLOPEN_Q`, which is `1x`, `3x`, or `10x` for `qLevel` `1`, `2`, or `3`
- the required success callbacks are `onMinusMoney(playerId, moneyType, cost, currentNum)` and `onUpdatePet(petId, "skillN", 0)`
- after `onUpdatePet`, the pet panel itself triggers `getFinalPraDefPet` and `finalPraMagDefPet`, so `petOpenSkill` does not need to push an extra pet property refresh callback

## Pet Guard Contract

`getPetGuardData`, `putDownPet`, and `movePetToPetGuardSid` are panel-driven pet guard RPCs. The shared refresh callback is `onUpdatePetGuardData(payload)`.

- `getPetGuardData` should both return the payload and emit `onUpdatePetGuardData`, because one guard panel uses a responder and the other calls it with `null`
- payload shape is `{lvData, petData}`
- `lvData` keys are `0..4`
- `petData` keys are `0..4`, `11..15`, `21..25`, `31..35`, `41..45`
- outer level key `0` is the shared outer guard level
- inside level keys `1..4` correspond to the four inner guard groups
- valid guard pets must satisfy creature `classIds == 10` and `useLv >= 50`
- one pet cannot appear in multiple guard slots at the same time
- current persistence is `player.characters.pet_guard_data jsonb`

`petguardout` and `petguardin` are separate client-visible currencies/items for the guard-upgrade UI, not placement-state fields. Their acquisition/spend flow is still unimplemented in the current Go server.

## Pet Skill Book Contract

`petBook` is a responder-driven pet panel RPC. The Flash client calls `_core.remote.call("petBook", new Responder(onBook), petId, bookItemId)`.

- the second argument is the dragged pet skill book item instance id from inventory, not a skill template id
- responder success is `f = 1`, `rf = true`, with `n` as the remaining stack count
- learn failure is `f = 1`, `rf = false`
- invalid or unusable skill book is `f = 2`
- invalid pet id, invalid drag source, or other bad input is `f = 3`
- usable pet skill books come from `data.data_tbl_item_template` with `type = 506` and `use_type = 2`
- the server can resolve the learned skill by exact item name match against `data.data_tbl_skill`, choosing the lowest skill level in that name family
- `petBook` learns into the first pet skill slot whose value is `0`; it must not write into locked slots with value `-1`
- duplicate and conflict checks need to compare the learned skill family, not only the exact skill id; the current server matches by shared `Name`, `CodeName`, or `ScriptReqL`
- after a successful learn, the server must emit `onUpdatePet(petId, "skillN", skillTemplateId)` and refresh pet derived properties so the panel updates final stats immediately
- passive pet skill bonuses are derived from `TBL_SKILL.buff_id` into `TBL_BUFF.prop*` and `prop_num*`, then merged into pet `final*` combat stats
- example mapping:
  - item template `3216` = `Thụ Bì Ngoại Sáo Siêu Cấp`
  - learned skill template `5527`
  - buff template `2113`
  - effect: `hpMax` and `finalHp` increase by `22%`

## Pet Skill Eligibility Rule

The book decides who may read it, as the client's book panel does (`PetFuncPanel.as`, `setBookInfo`):

- the pet's `class_id` must be in the book's `req_class` and its `q_level` at least the book's `propl_num`
- `class_id` (1 to 7) is the family. `class_ids` is the kind used by the guard and evolution panels: every divine beast has `class_ids = 10`, so it must never be compared with `req_class`
- pet equipment uses the same `class_id`; before 25 Dec 2026 the server used `class_ids`, and divine beasts could neither wear gear nor learn most skills
- `TBL_SKILL.cre_kind` (`family|quality`) does not limit who learns the skill: `Thụ Bì Ngoại Sáo Siêu Cấp` has `3|3` but its book 3216 is for families 1 to 6. It is only used to leave out skills of a foreign family with the same name in a family book draw
- refused books answer with responder failure `f = 2`
- `Phóng Thích Năng Lượng` (book 1123) is for family 4 (machines) only. `Phong Thần Bạo Nộ` (skills 2611 to 2613, `7|1`) has no book of its own; only the BOSS family books (`|7|`) name that family, and they list no skills

## Pet Equipment Contract

`petEquipOn` and `petEquipOff` are callback-driven pet panel RPCs. They use dedicated pet-equip item slots, not the normal character equipment range.

- `petEquipOn(petId, itemId)` takes the pet id and the dragged pet equipment item instance id from the bag
- `petEquipOff(petId, itemId)` takes the pet id and the equipped pet item instance id currently attached to that pet
- valid pet equipment templates come from `TBL_EQUIPT_TEMPLATE` with `kind = 9` and `position = 50..57`
- pet gear validation should check `req_level`, `req_class`, and `req_class_id`
- the client uses `GamePredef.SLOT_SID_PET_EQUIP = [1000, 1200]`, so pet-equipped item instances must move into real SIDs `1001..1200`
- server persistence now uses:
  - item `slot_type = 6` for pet-equipped items
  - pet `property.equ1..equ8` for slot ownership
  - pet `property.equipGroup` for a stable pet-equip SID group
- `Pet.ToDTO()` and `Pet.ToSceneDTO()` must both expose root `equ1..equ8`, because the pet manager panel and battle HUD read those fields directly
- callback order matters:
  - `petEquipOn`: `onUpdatePet`, then `onMoveItem`, then `onRefreshPetProp`, then `onPetEquipOn`
  - `petEquipOff`: `onMoveItem`, then `onUpdatePet`, then `onRefreshPetProp`, then `onPetEquipOff`
- `onPetEquipOn` payload shape is `{pid, pos, oldSid, newSid}`
- `onPetEquipOff` payload shape is `{pid, pos, sid}`
- in those pet-specific payloads, `oldSid`, `newSid`, and `sid` are item instance ids, not slot ids
- `player.character_items` has a unique constraint on `(character_id, slot_type, slot_index)`, so replace-equip flows need a temporary slot hop before moving the new item into the pet slot
- deleting a pet should move equipped pet items back into the bag before deleting the pet row, otherwise those items become unreachable

## Pet Equipment Stats (audit 2026-12-24)

- Suits (`application/pet/suits.go`): lines count by the worst color of the pieces worn, blue half, purple full, best color double. Ordinary line n needs n+1 pieces; the exclusive slots 7 and 8 need both.
- Suits can raise learned skills to a stronger form. The pet keeps the learned id; `Pet` shows the form in use (`skill_forms.go`), and battle orders accept either through `UsablePetSkill`.
- A locked line is a percent of the piece's own main line and works only on a bound piece.
- Each level a pet gains raises one random learned skill, at most to level 3 (`GrowPet`).
- Passive skills add their buff row to the pet's stats. Passives whose numbers stand only in text: see "Special passives" below.
- Pet gear never loses durability: the client gives no rate.

## Pet Bind And Skill Delete Contract

`bindedPetByPlayer` and `petDelSkill` are linked pet-panel RPCs.

- pet DTO `binded` must no longer be hardcoded; the server now resolves it from:
  - persisted `pet.property.binded`
  - fallback creature template `is_bind`
  - default `0`
- `bindedPetByPlayer(petId)` persists the lock state and emits `onUpdatePet(petId, "binded", 1)`
- `petDelSkill(petId, slotIndex, passwordHash)` uses the real skill slot index `1..15`
- `petDelSkill` works on free pets too; a locked potion locks the pet (`pet-lock-rule.md`)
- the delete cost item is `ItemConfig.ITEM_PET_SKILL_DEL = 1364`
- successful delete consumes one stack of that item and emits:
  - `onUpChaSlotStackNum(itemInstanceId, remainingStack, sid)` when the stack remains
  - `onDelCharactorSlot(itemInstanceId, sid)` when the stack is exhausted
  - `onUpdatePet(petId, "skillN", 0)`
  - `onRefreshPetProp`
- `petDelSkill` reuses the secondary password flow already used by protected pet RPCs and should cache the accepted hash with `setClientDP`
- clearing a pet skill must recompute passive pet skill bonuses immediately, because pet skill buffs are merged into final pet `final*` combat stats

## Pet Bag Item Summon Contract

Pet bag summon items are part of the normal item RPC flow, not a separate pet RPC.

- supported server entry point is `useItem(targetType, targetId, slotId)`
- supported pet-summon bag templates currently come from `data.data_tbl_item_template` with:
  - `use_type = 1`
  - `type = 508` or `550`
- the server resolves the summoned pet from normalized `item name + description`, not from `i1/i2`
- supported description patterns:
  - single pet: `Chứa pet <name>`
  - random one-of-many: descriptions containing `hoặc`
  - fixed-count multi-pet: `N pet <name>`
- unsupported for now:
  - choose-one descriptions such as `Có thể chọn nhận 1 trong 3`, `Chọn nhận 1 pet`, `Mở chọn nhận`
  - ambiguous generic bags like `pet hệ rồng`
  - direct `type = 509` pet keys
- successful item use now:
  - consumes the bag item stack as normal
  - emits the usual bag callback `onDelCharactorSlot` or `onAddCharactorSlot`
  - emits `onAddPet(petDto)` once for each contracted pet
- pet creation must go through batch contract logic with slot-capacity precheck so one bag cannot partially summon pets when the pet list is full
- the new pet batch path lives in `pet.Service.ContractPets`

## Pet Stat Bonus Channels (parity with character)

Pet `EquipmentStatBonuses` mirrors the character struct: `Flat`, `Percent`, `Float`. The aggregation pipeline routes raw equipment-template prop ids the same way characters do:

- raw 24 → `Percent[1]` (HP %) and raw 25 → `Percent[2]` (MP %), matching `character.EquipmentPropUsesPercent`
- raw 14, 26-32 → `Float` bonuses for special pet stats (Defy, ResiCritical, ResiDefy, EnhPhyHurt, EnhMagicHurt, BreakReborn, CriticalDamage, DebuffSuccRate)
- everything else → `Flat`, keyed by raw prop id (1=HP, 2=MP, 4=Atk, 5=MAtk, 6=Def, 7=MDef, 8=Hit, 9=Dodge, 11=Speed, 12=Combo, 13=Crit, 14=PraDef, 15-16=ReduceHurt1/2, 17-19=Resi*, 34=Reborn)

Application order inside `applyEquipmentBonuses`: flat → float → percent (percent applied LAST so it scales the flat additions, mirroring character's `applyPct`). Percent is supported only for HP/MP/Atk/MAtk/Def/MDef/Speed - the same canonical seven from `character.applyPercentBonus`.

Skill bonuses (`SkillStatBonuses`) still apply AFTER `applyEquipmentBonuses` via a separate pass. This means equipment % and skill % currently compound multiplicatively across the two passes (within each pass, multiple sources sum first per character formula). If/when full additive aggregation between equipment and skills is required, fold skill bonuses into the equipment accumulator before applying.

### Pet attribute key fix (2026-05-06)

Raw equipment-template attribute prop ids match the character canonical mapping in `character.EquipmentPropToStat`:

- `20 = Strength` (was correct)
- `21 = Stamina` (was incorrectly read as Agility)
- `22 = Intelligence` (was correct)
- `23 = Spirit/Energy` (was correct)
- there is **no raw template key for Agility from main equipment** - characters get Agility only from gems

`pet.RecalculateStats` now reads `attrBonus[21]` into the Stamina line; the Agility line takes only `AptAgilityEx` with no equipment contribution.

## Pet PVE Tower (PPVE) Contract

`challengeNextFloor` is a new inbound RPC (M8 Batch 2). It is fully registered and wired.

- Request body: `[null]`
- Server immediately pushes `changePPLoadingState(charId)` then returns empty `_result`.
- After bookkeeping, pushes `onSendReplayPPVEPanel(result, floorNum, replayId, rankList, myRank)`.
- Live wire shape from catalog_in.md: arg1=-1 (result), arg2=140 (floor), arg3="ts_cid" (replayId), arg4=rankList array, arg5=-1 (myRank).
- Carving tower, tries for gold (help text of the original): 10, then 20, then 50 for every further one, no daily limit. `freeTime` in the state counts free and bought tries together; the answer splits them (`freeTime` free, `goldClgTime` bought), bought ones are used last. Exchange for gold (25 gold, 50 KP): one a day for every 5 floors passed (`pay_exchange_time` of the floor passed); `gold4awardTimeDaily` in the answer is what is left.
- PPVE state is persisted via `FeaturePetPVE` (domain/statfeature constant added in M8) into the generic character feature state store.
- `PPVEService` lives at `internal/application/pet/ppve_service.go`.
- Handler lives at `internal/presentation/rtmp/handlers/activity/ppve.go`.
- State fields: `ppvefloor`, `todayFloor`, `kp`, `freeTime`, `goldTime`, `goldClgTime`, `awardTime`, `gold4awardTimeDaily`, `mlv`, `lastResetDay`.
- Daily reset: `freeTime` resets to 3, `todayFloor` resets to -1 on first challenge of a new calendar day.
- Max floor cap: `PPVEMaxFloor = 150`; no advance beyond that.

Open questions (combat-resolution stub):
- Full PPVE combat simulation against defending pets is NOT modeled. `challengeNextFloor` auto-advances floor by 1 on every challenge (always succeeds while free challenges remain).
- Live capture shows result arg1=-1 which client routes into `addPPLog`. The exact meaning of -1 (win/loss/replay code) is not confirmed.
- No kp reward on floor advance is implemented yet; kp management is deferred.
- `onUpdatePPVEPanel` and `GetPPVERank` still return partial/empty data — fixing those is a separate task.

## Special passives (2026-12-24)

Numbers come from the skill and buff texts. Table: `application/combat/pet_passives.go`; engine: `domain/combat/passive_effect.go` (rides on `RoundBuffs`, like the fairy skills); panel stats: `domain/pet/base_shift.go`. Unit tested. In the game client only Burin's shield was seen (its effect in round 1; the amount it takes off was not measured).

| Skill (code) | Pet | Effect at level 1 / 2 / 3 |
|---|---|---|
| Da Kháng Tính (490401) | Phù Thủy Tà Ác | 50 / 75 / 100% to remove one debuff each round: damage first, then control, never stats |
| Lưu Hỏa Kiếm Pháp, Thánh Quang Khu, Linh Thú Thủ Hộ (542501, 542701, 543001) | by class | 50 / 75 / 100% to remove one debuff each round |
| Cận Vệ Thánh Nữ (492601) | by class | each round: shield against 3 hits, each cut by 50 / 75 / 100% of max MP |
| Thần Hựu (508501), Định Hồn (506401) | by class | debuff resistance +5 / 7 / 10; rage resistance +5 / 10 / 15 |
| Kiên Bàn Tâm (702032) | Kim Tước | removes 1 / 2 / 3 debuffs each round |
| Duy Hộ (519001) | Momo 2 | healing received +5 / 10 / 15% |
| Uy Nghiêm Của Rồng (702027) | Long Tiểu Thanh | critical +10 / 12 / 15, speed +100 / 200 / 300, damage taken -5 / 10 / 15% |
| Chiến Đấu Máu Lửa (702049) | Bạch Hổ Cuồng Nộ | attack +0.6 / 0.8 / 1% for each 1% HP lost |
| Kim Trư Hộ Thể (702011) | Burin | round 1: shield of 10 / 15 / 20% of Burin's max MP on the ally with the least HP |
| Tịnh Hồn Sam, Tịnh Hồn Sam Ma (536201, 537001 and their upgraded forms) | Linh Long, Tiểu Linh Long | 25 / 35 / 50% before acting: shield of 7% max MP against physical (Ma: magic) damage |
| Phản Kích Pháp Thuật (701788) | Hắc Nhân Mã, Xích Luyện Phi Mã | 40 / 44 / 50% (gem form 60746: 65%) plus the own counter to strike back with Sáng Thế Chi Phá, instead of the plain counter |
| Vô Song Loạn Vũ (701900) | Đại Thánh Chí Tôn | a kill with Bách Biến Trùng Kích chases 1 / 2 / 3 enemies, once a cast: the one in the middle of the back row (the boss, place 0) first while it stands, the rest random (Phan, 31 Dec 2026; the original text says random only) |
| Tài Nguyên Quảng Tiến (702020) | Jery | a kill with Thiên Kim Nhất Trịch heals 15 / 30 / 45% max HP |
| Thay Đổi Trí Năng (491801) | Dê Con | moves 30 / 60 / 90% of base magic attack, dodge and MP to attack, hit and HP |

In client-web whoever strikes again at once with a blow of the close kind (the chases of Vô Song Loạn Vũ and Đột Kích Bí Mật) stays out there: the name shows, the run goes straight to the next target, home comes after the last blow (`client-web/src/game/followUp.ts`, Phan, 31 Dec 2026). The server still tells a way home after each blow.

Readings the text leaves open: shields replace each other and do not add up; striking back and chasing cost no MP; some "Ma" texts say "vật lý", the name was followed; Kiên Bàn Tâm covers poison, dizzy, ice, stone, silence and broken defence.

Closed, because the data gives no number or contradicts itself: Truyền Nhân Naga (how long its three states last: 0 or 9999999), Sinh Mệnh Luân Hồi (when it works: two different texts), Huyết Mê levels 1 and 2 (amount), Nhật Tiến Đấu Kim (amount), Thần Hộ Thân (chance), the reflect part of Chiến Đấu Máu Lửa (amount), Kích Thích Tiềm Năng (its "hệ số phẩm chất" is defined nowhere), Cân Bằng Chi Thược (which attribute "tinh thần" is), Tự Hồi Phục and Kết Giới Tà Năng (amounts).

## Skills a divine beast is born with (25 Dec 2026)

- `internal/application/pet/default_skills.go`: the list of `data_tbl_creature_skill`, then the main skill, up to 5 slots. Not tried in the game yet.
- The table leaves the main skill out for 11 beasts and Xích Luyện Phi Mã: Hắc Nhân Mã 6365, Đại Thánh Chí Tôn 6712, Moltres 6839, Võ Sĩ Shiba 6891, Burin 6920, Jery 6950, Long Tiểu Thanh 6969, Kim Tước 6984, Huyền Minh Linh Vũ 7002, Bạch Hổ Cuồng Nộ 7017, Lôi Lân Ảnh 7038. Sources: `spec_skill` in `GameIntroPanel.as` (the first six) and the exclusive suits (`si_code_name` with `req_class_id`, all of them). No book teaches these skills.
- Evolution keeps the learned skills. A beast handed out already evolved gets the list of its first form (`relate_id` of the creature handbook).
- Kim Hổ, Momo and Thần Long Viễn Cổ have exclusive suits for a skill that has a book (Tấn Công Cấp Tốc, Khóa Mục Tiêu, Tích Lực Trung Cấp), so it is not a birth skill.
- Still empty, no source: Hổ Bì Dương and its evolved form, 4 Tân Niên Tiểu Ngưu, Tân Niên Kim Ngưu, Kim Ngưu evolved, Du Bảo, Chim Ưng, Hỏa Ngưu Vương, Ác Long Sơ Sinh.
- `internal/application/combat/pet_areas.go`: 12 skill codes of divine beasts name several targets but have `area_attack` -1, so they hit one target. They now use `target_num`. About 30 skills of monsters and bosses have the same gap and were left alone.
- Owner's rule (25 Dec): a pet that has birth skills in the data gets all of them whenever it is made, never a random one; a pet without any stays empty. Ác Ma Quấy Phá and Nấm Điện get 3, Công Chúa Ác Ma and Hoàng Tử Thiên Sứ get 1 (all the data and the handbook give them). The grown Nấm Điện (1432) takes the 3 of Nấm Điện; that link is ours, by the name.
- 29 Dec: every pet out of a bag was checked against the table, the handbook and the client's guide. Only Bạch Hổ Cuồng Nộ lacked one: Đột Kích Bí Mật (7032, `skill_id4` of the handbook), now given. It works in fights too: after a kill with Thú Vương Đột Kích in any form, 40 / 60 / 80% to hit three random enemies at 150% with skill 7035 (Ẩn Bí Đạo Tặc). That 7035 is this blow is our reading: it stands right behind, hits three and has no text. Pets made before keep their old skills. Twelve pets of bags have no birth skill in any source: Hổ Bì Dương, Kim Ngưu, Bạo Liệt Long, Bàn Thạch Long, Hỏa Cơ Giáp, Ma Thạch Tượng, Thợ Săn Eskimos, Nai Xanh, Thiên Ma Chiến Tướng, Ma Nhãn, Thái Cổ Cự Nhân, Mãng Xà Thượng Cổ.
- `bin/peakchar -birth [-only names]` adds missing birth skills at level 3 to the pets of the peak characters. Signed-out characters only, then delete `player:cold:pets:<id>` in Redis, or the old pets come back at the next sign-in.
- 25 Dec: Di Hình Hoán Vị and Sức Mạnh Phán Quyết work (`pet_states.go`, `passive_state.go`). Silence, taunt, rebellion and confusion used to end one turn early, because the last turn was counted off before the holder acted; they now last through it (`endTurn` in `status_effect.go`), for every fighter.
- 29 Dec: the taunt of Sức Mạnh Phán Quyết is a deed of its own after Lôi Đình Thần Phạt (companion skills 7054-7056, state 893 Kích Nộ), so the player sees the pet do it. It needs a target that still stands. State 110 (all Trào Phúng skills) forces plain blows at the caster; it was read as rebellion, a random target, before.
- 25 Dec, harmful states: Bách Biến Trùng Kích, its stone forms and Trùng Kích Truy Kích have buff column -2 and used to leave nothing. They now leave one of the states their text names (`mixed_states.go`: buffs 3271 to 3273, chase form also 296 and 299) with the original odds and turns; equal shares are our reading, no source. ㄨLôi Đình Thần Phạtㄨ casts again at 5 / 10 / 15%. The taunt icon comes with the blow itself. States from attack procs (elves: broken defence, poison, burning mana, silence, seal) now show the original icons 2774 to 2791 on the enemy. Still without a size in the data: Khắc Ấn Linh Hồn, Suy Yếu Linh Hồn, ∮ and ㄨ of Khóa Mục Tiêu, Gai Hút Máu, Ma Thần Nhập Thể.

## Training check, 25 Dec 2026

- The client shows the pet stats it last received. Every change must send `onRefreshPetProp`; `utils.SendPetProperty` and `utils.RefreshBattlePet` do it. Evolution, feather, skill upgrade, contract, handbook, talents and the pet guard now do.
- A handbook entry also sends `onUPP {activePetObject}`, because `PetHandbook` and `PetEvolutionPanel` read it from the player. The client stores it (read in the compiled `CallBack`, see `pet-training-panel-client.md`).
- Changing the battle pet refreshes both the new pet and the one it replaces, after the change, so the owner's bonuses show.
- `internal/application/pet/summon.go`: a battle pet may be at most 5 levels above its owner, the owner needs the creature's `useLv` (both also checked by `ResolveBattlePetSelection` when a pet is called in the middle of a fight, since 2026-12-25; recalling the standing pet is never refused), a pet with souls cannot be deleted, and a deleted or fused pet leaves the pet guard.
- `delPetByClient` needs the protection password above growth 1.3 (`PET_GROWRATE_NUM[1]`).
- Following a pet ignores the pet id the client says it followed before.
- Talent bag answers: the client applies `d` after `a`, so a slot is never in both.
- Pet arena and carve space fights work the stats out again (`cmd/gameserver/fresh_pets.go`) instead of using the saved ones.
- Not tried in the game yet. No server check for the level 50 the client asks before opening the pet guard.

## Books whose skill has another name (29 Dec 2026)

- A book finds its skill by name. 15 books carry another translation of the name and taught nothing; `internal/application/pet/skill_book_names.go` pairs them with their skill ("Thánh Thú Hủy Diệt" 4775 to 4779 teach "Thánh Thú Bảo Hộ").
- When two skills share a name and a level, the first one of the table counts: "Man Lực" (2242) teaches 4172 (+5% / -5%), not 60903 (+5000).
- Still refused, and not spent: 803, 874, 881 (BOSS family, the text names no skills), 889 (names two skills that do not exist), 1130 (its skill is an empty row), 2247 to 2249 (test books of the original).

## Hidden pet stats (29 Dec 2026)

- `internal/domain/pet/hidden_rates.go` holds the plain damage cut and the refusals of 26 pets from the table of hidden stats in Phan's reference folder (approved, number 9 of `docs/research/2026-12-29_05_DRIVE_CHUAN_SO_VOI_SOURCE_RESEARCH.md`). They are set before gear and skills, which add to them. The plain cut still stops at 75% and a piercing blow passes it.
- Read from signs, not said by the table: evolved forms and the variants 1432 (Nấm Điện) and 851 (Momo) keep the values of their pet; "Dogi" is Võ Sĩ Shiba (the name pictures of the folder show a Shiba in armour). Phoenix (鸣鸾) is not in our data.
- Counter of Đinh Long and Thần Long Viễn Cổ, both forms, is 25 (number 10): seed and migration `20261229155144_dragon_counter.sql`. The client export stays as it is.
- The other divine dragons (class_ids 10) have counter 25 too, because Phan asked for it on 30 Dec 2026, not because a source says so: Ác Long Sơ Sinh (was 0), Linh Long and Tiểu Linh Long (15), Long Tiểu Thanh in both forms (20). Migration `20261230063000_divine_dragon_counter.sql`, test `dragon_counter_test.go`. Dragons that are not divine keep the original data. Loni (8) and Lôi Lân Ảnh (5) are of the Long family but are not named dragons: they keep the original data (Phan, 30 Dec 2026).

## Hidden growth of the last stars

- 9 / 10 / 11 / 12 stars add 0.1 / 0.3 / 0.35 / 0.4 to the growth on top of the pills (`TipCre.as` of the client), so 12 pills of 0.13 count as 1.96. `Pet.QualityFactor()` counts it in stats and fights; `grow_rate_add` keeps only the 1.56 of the pills. Test `star_growth_test.go`.
- The window of the original shows the bare 1.56 and only the tip shows 1.96. Since 30 Dec 2026 the page "Thông tin" of client-web shows the full number too (`strengthened` in `client-web/src/game/pets.ts`), because Phan expects 1.96 there.

## Percents of a pet add up (30 Dec 2026)

- Gear percents and skill percents share one factor: (all plain numbers) x (1 + the sum). They multiplied before. Approved by Phan (S3). `internal/domain/pet/skill_bonuses.go`, test `percent_sum_test.go`.
