# Item & Inventory System

## Item-Use Target Gate

The Flash item-use contract uses `useType` only as a target gate (`1` character, `2` pet, `3` either, `4` not directly usable) before branching by item `type` and special item IDs. The choose-one package panel contract is `useItem` -> server callback `itemMultitoSel({packItemList:{idx:{ti,ii,n,q}}, packGetNum}, sid)` -> client RPC `selMultiItemByIdx(packItemSid, selectedIdx)`; the responder returns `0` to close the panel or a positive remaining count to keep it open. Current server support matches this choose-one flow, but generic item use still misses full server-side `useType` target enforcement, general pet-target consumable routing, paid package `usePackageByMoney` / `onUsePackageByMoney`, and `onItemUseCallBack` confirmation wiring. See `docs/research/2026-04-25_02_ITEM_USE_PANEL_CONTRACT_RESEARCH.md`.

## Core Data Tables

TBL_CHARACTOR=2, TBL_CHARACTOR_SLOT=9, TBL_CREATURE=12, TBL_EQUIPT_INSTANCE=18, TBL_EQUIPT_TEMPLATE=19, TBL_ITEM_INSTANCE=28, TBL_ITEM_TEMPLATE=29, TBL_MAP=33, TBL_NPC=35, TBL_PET=39, TBL_QUEST=45, TBL_SKILL=52, TBL_BUFF=66.

Slot object: `{id, sid, type, itemId, stackNum, tid}`.

Client item category constants used by the Flash client:

- Kinds: `1=ITEM_KIND_MAINHAND`, `2=ITEM_KIND_SUBHAND`, `3=ITEM_KIND_DEFENCE`, `4=ITEM_KIND_JEWELRY`, `5=ITEM_KIND_ITEM`, `6=ITEM_KIND_MATERIAL`, `7=ITEM_KIND_PET`, `8=ITEM_KIND_MAGICWEAPON`, `9=ITEM_KIND_PETEQU`, `10=ITEM_KIND_FLYER`, `11=ITEM_KIND_DRESS`, `12=ITEM_KIND_GATHER`, `13=ITEM_KIND_WING`, `14=ITEM_KIND_FEATHER`.
- Kind `1` / main hand: `100=HAMMER`, `101=STICK`, `102=GUN`, `103=SWORDONE`, `104=GUITAR`, `105=BAT`.
- Kind `2` / sub hand: `200=SHIELD`, `201=BOOK`, `202=CUFF`, `203=KNIFE`, `204=PICK`, `205=GLOVE`.
- Kind `3` / defence: `300=HAT`, `301=CLOTHES`, `302=TROUSERS`, `303=BELT`, `304=SHOE`, `305=SHOULDER`.
- Kind `4` / jewelry: `400=NECKLACE`, `401=RING`, `402=JEWELRY1`, `403=JEWELRY2`.
- Kind `5` / item: `500=REEL`, `501=MEDICINE`, `502=FOOD`, `503=JEWEL`, `504=STAR`, `505=SKILLBOOK`, `506=CREBOOK`, `507=PETFUNC`, `508=QUEST`, `509=KEY`, `510=MW_REPAIR`, `511=MW_SKILL_RESET`, `512=PETEQU_LEVELUP`, `513=PETEQU_MODCOLOR`, `514=MW_TRANS`, `515=FISHING_TOOL`, `516=FORMULA`, `517=TEMP_BAG`, `518=WING_ENHANCE`, `521=FAIRY_SKILL_ITEM`. Extra client-only item-related constants: `519=MW_PROP_RESET`, `520=TARGET_ITEM`, `522=MW_STAGE_EIGHT`, `523=SUBLIME`, `524=RESTRAIN`, `527=QILINGSTORE`, `551=STAR_ADD`, `552=STAR_SPEED`.
- Kind `6` / material: `600=DIAMOND`, `601=METAL`, `602=WOOD`, `603=JADE`, `604=CLOTH`, `605=FUR`, `610=FISH`, `611=PLANT`, `612=HERB`.
- Kind `7` / pet: `700=PET_HUMAN`, `701=PET_MONSTER`, `702=PET_PLANT`, `703=PET_MACHINE`, `704=PET_DEVIL`, `705=PET_DRAGON`.
- Kind `8` / magic weapon: `800=MAIN_MAGICWEAPON`, `801=SUB_MAGICWEAPON`.
- Kind `9` / pet equip: `900=PETEQU_SPUR`, `901=PETEQU_NECK`, `902=PETEQU_BELL`, `903=PETEQU_WING`, `904=PETEQU_ARMOR`, `905=PETEQU_CUFF`, `906=PETEQU_DRAGON1`, `907=PETEQU_DRAGON2`.
- Kind `10` / flyer: `1000=FLYER_SUBTYPE`.
- Kind `11` / dress: `1100=DRESS_SUBTYPE`.
- Kind `12` / gather: `1200=GATHER_GLOVE`, `1201=GATHER_ROD`.
- Kind `13` / wing: `1300=WING`.
- Kind `14` / feather: `1400=FEATHER_MIX`, `1401=FEATHER_A`, `1402=FEATHER_B`, `1403=FEATHER_C`, `1404=FEATHER_D`.

## Item Instance Field Mapping

Key mappings (Go -> Flash client):

- `TemplateID` -> `tid`, `cid`, `giid`, `tplId`
- `ID` -> `id`, `itemId`
- `StackCount` -> `stackNum`, `stackCount`
- `IsBound` -> `binded` (NOT "isBound")
- `EnchantLevel` -> `enchantLv`
- `StarLevel` -> `starLv`, `upgradeNum` (client tooltip reads this for star display)
- `ColorCode` -> `color`, `colorCode` (instance overrides template)
- `Durability` -> `endure` (NOT "durability")
- `MaxDurability` -> `maxEndure`
- `SlotType` -> `slotType`, `SlotIndex` -> `slotIndex`
- `CalculateSID()` -> `sid` (computed global slot ID)
- `ItemType` -> `itemType`, `type` (table type 28 or 18)

Item Template fields all use camelCase JSON tags: `itemLevel`, `color`, `colorCode`, `iconCode`, `reqLevel`, `reqClass`, `bindType`, `propType`, `proplNum`, `useType`, etc.

Combined DTO structure: `{"type": 28, "inst": {...}, "temp": {...}}`.

Field priority: Instance `color` overrides template `color`. Instance `binded` for binding checks. Template `itemLevel` for display.

Missing fields fix: `f` (field data JSON string, `"{}"` when empty), `t` (type value from template, defaults to `-1`).

## SID Boundaries

`CalculateSID`/`ParseSID`: Bag=2101..2310, Quest bag=2311..2340, Pet item bag=2341..2370.

## Item RPC Argument Hardening

Flexible integer parser for mixed types (`float`, `int`, `int64`, unsigned ints, numeric strings). Applied to `UseItem`, `DropItem`, `EquipOn`.

## Inventory Bag Fix

Warm inventory logic aligned with slot enums. Slot capacities from domain constants (`DefaultBagSlots`, `DefaultQuestBagSlots`, `DefaultPetItemBagSlots`, `EquipSlotMax`).

## Equipment Property Name Mapping

Equipment properties (numeric ID -> Vietnamese name): 1=Gioi han HP, 2=Gioi han MP, 3=Nang luong, 4=Cong vat ly, 5=Cong ma phap, 6=Phong vat ly, 7=Phong ma phap, 8=Chinh xac, 9=Ne tranh, 10=Phan kich, 11=Toc do, 12=Lien kich, 13=Bao kich, 14=Xuyen phong ngu, 20=Luc (STR), 21=Nhan (AGI), 22=Tri (INT), 23=Than (SPI), 24=Gioi han HP (%), 25=Gioi han MP (%), 27=Khang bao kich, 28=Khang debuff, 29=Khang xuyen.

Active soul properties: 1=Cong vat ly, 2=Cong ma phap, 3=Bao kich, 4=Xuyen phong ngu, 5=Giam sat thuong vat ly, 6=Giam sat thuong ma phap, 7=Giam sat thuong, 8=Tang HP.

## Equipment Flag Fields

`flag`: For standard/pet equipment: `sublimeId`, `sublimeElement`, `sublimeAdd`. For spirit weapons (slots 15-20): `propType` and `propVal`. Example: `{sublimeElement:1,sublimeAdd:0,sublimeId:50}`.

`flag2`: Ky Linh (spirit companion) data. 3 lines (indexes 0-2), each with `t` (property code), `v` (current value), `max` (maximum cap). Example: `{0:{t:60,v:0.025,max:0.025},1:{t:5,v:2500,max:2500},2:{t:59,v:0.011,max:0.025}}`.

`flag3`: Pet equipment stone slots. Keys `1..6` represent pet stone slots. Example: `{1:[1,1,12345],2:[1],3:[1]}`.

## Material Mixing

RPCs: `materialMixOne(num, itemID, tempBagFlag)` and `materialMixAll(num, itemID, tempBagFlag)`. `num` = quantity consumed per attempt (2-5).

Quality system (ColorCode): 0=White, 1=Green, 2=Blue, 3=Purple, 4=Orange, 5=Red (max). Client display: `color = Math.ceil(quality / 5)`.

Success rate: Normal materials (colorCode != 4): `num * 20%`. Rare materials (colorCode == 4, orange): `num * 6%`.

Response format: `{"slotId": <id>, "num": <remaining stack>, "flag": <success bool>, "finalNum": <quantity produced>}`.

## Equipment Quality & Prefix System

Equipment items have a `ColorCode` (0-5) determining display color and Vietnamese quality prefix (`preNameType`).

ColorCode to Prefix & Color: 0=(none), 1=Binh Thuong/White, 2=Cuong Hoa/Green, 3=Tinh Xao/Blue, 4=Hoan My/Purple, 5=Trac Viet/Orange-Yellow.

Quality -> ColorCode: `(quality + 4) / 5` clamped to [0, 5]. Quality 1-5->1, 6-10->2, 11-15->3, 16-20->4, 21-25->5.
Quality -> PrefixType: `quality % 5` (where 0 becomes 5), cycles 1-5 within each tier.
ColorCode -> Representative Quality: `((colorCode - 1) * 6) + 1`.

Equipment creation now derives `preNameType` from `ColorCode` instead of hardcoding `0`. Falls back to template color data when caller doesn't provide color code.

## Equipment Active List Sync

`equipActiveList` built from currently worn equipment. Key = `sid`, value = `true` when template's `activeEquipId > 0` AND required template currently equipped; otherwise `false`.

Emitted at: `onChooseCharactor` (login), `onEquipActiveList` in `equipOn`, `equipOff`, and auto-equip flow of `useItem`.

## Check Equip Edit Compatibility

Registered no-op handler for `checkEquipEdit` RPC. Client probes this when opening equipment/wing panels. Returns no pending state. If server later persists interrupted equipment-edit workflows, should load saved object and trigger `onGetEquipEditObj`.

## Equipment Display Contract

Implemented a shared application-layer equipment display contract in `internal/application/item/display_contract.go`.

Primary entrypoints:

- `BuildClientItemDTO(it *domainitem.Item)`
- `BuildClientItemDTOList(items []*domainitem.Item)`
- `ApplyEquipmentDisplayContract(recordData, templateData)`

Purpose: keep all runtime equipment payloads aligned with the Flash client tooltip contract used by `TipEquip`, `EquipFunc`, inventory callbacks, `equiptList`, and gamedata hydration.

Centralized behavior now includes:

- color-tier fallback resolution in this order: instance `colorCode` -> instance `q` / `quality` -> instance display `color` -> template `colorCode` -> template `color`
- display alias normalization for `color`, `colorCode`, and `preNameType`
- bind normalization to client string flags `binded = "0" | "1"`
- template fallback injection for `mainProp1/2`, `mainPropNum1/2`, `prop1/2`, `propNum1/2`, `activeProp`, `activePropNum`, `bindMainPropNum1/2`, `holeNum`, `endureMax`
- default compatibility fields for `element`, `maker`, `flag`, `flag2`, `flag3`, `t`, and `t1..t10`
- durability alias population for `endureLeft` and `endureMax`

Current runtime coverage:

- item RTMP handlers now route equipment callbacks through the shared builder instead of using raw `ToDTO()` for bag, equip, temp bag, craft, prefix-change, jewel, maker, mix, bind, and use-item flows
- `sendInventoryUpdate` and `getInitSlot` use the shared builder
- appearance sync now uses the shared builder for `equiptList`
- gamedata normalization delegates to `ApplyEquipmentDisplayContract` instead of maintaining separate handler-local color/prefix logic

This was intentionally implemented as application-layer composition, not repository formatting, so domain rules stay in `internal/domain/item/display.go` while presentation only sends normalized payloads.

Focused tests cover:

- equipment DTO normalization from template fallbacks
- quality-driven fallback for `colorCode`, display `color`, and `preNameType`
- default compatibility values for `flag` and `t1..t10`
- durability alias output and bind normalization

Quest reward equipment now randomizes core prop-line assignment from the template stat pool (`mainProp1/2`, `prop1/2`) before rolling the numeric values from the client `EQUIPT_QUALITY[q-1..q]` range. This keeps reward equipment template-derived while no longer forcing a fixed prop layout.

Crafted equipment produced by `newMake` now uses the same template-pool prop shuffle and multiplier-based value rolls when a preview-selected quality is applied. The plain `UpdateEquipmentQuality` path remains non-rerolling so systems like change-prefix do not overwrite existing rolled stats.

## Item Handler RPCs (40+ methods)

Equipment: `equipOn`, `equipOff`, `getInitSlot`, `isEquSid`. Inventory: `moveItem`, `moveItemNum`, `dropItem`, `bagSort`, `moveItemToPage`, `itemToTarget`. Item Use: `useItem`, `useItemGold`, `useMultiItem`, `useTransport`, `useTransportGroup`. Recovery: `fullHpRecoverByItem`, `fullMpRecoverByItem`. Repairs: `repair`, `repairAll`. Appearance: `setDressHide`, `checkEquipEdit`, `checkLimitWingEffect`, `checkSameDay`. Temp Bags: `getTBag`, `openTempSlot`, `openmxTempSlot`, `mxBagSort`, `tempBagSort`, `oneKeyOpenAllMXTemp`. Equipment Modifications: `changePrefix`, `sureChangePrefix`, `changeSoul`, `sureChangeSoul`, `changeElement`, `sureChangeElement`, `changeBind`, `sureChangeBind`, `changeLevel`. Equipment Operations: `equResolve`, `starOne`, `starAll`, `getStarNum`. Sockets: `getHoleNum`, `holeDig`, `getJewelData`, `jewelSet`, `jewelDel`, `jewelUpdateOne`, `jewelUpdateAll`. Crafting: `newMake`, `getMakeColor`, `materialMixOne`, `materialMixAll`. Item Management: `bindItem`, `changeName`. Social: `useSeek`, `useTrack`, `useFootle`, `useAntiFootle`, `useSnowBall`, `useHalloweenCard`, `useFestFootle`, `useRadar`.

### Transport Scrolls (Track A)

`useTransport(mapID)` consumes a regular transport scroll (priority: 1036, 1363, 2946, 1515, then senior IDs as fallback) and teleports the caller. `useTransportGroup(mapID)` validates group leadership via `groupService.IsGroupLeader`; non-leaders are charged the regular cost. `useItemGold({tid, mid})` is the client's "I have no scroll, pay gold" path — server still tries the matching item priority list defensively before charging gold. All three share `chargeAndTransport` -> `performTransport` in `internal/presentation/rtmp/handlers/item/transport.go`. If the player has no item, gold is deducted from `Money` (when `SelectedMoneyType == 2`) or `MoneyBind` (otherwise) — costs: regular `transportRegularGoldCost = 1000`, senior/group `transportSeniorGoldCost = 5000`. When neither item nor gold is available, the client receives `onSystemMidMsgOrNote` and the teleport is aborted. Item path emits `onDelCharactorSlot`/`onUpChaSlotStackNum`; gold path emits `onUPP` with the updated money field. Map validation rejects `mapID` with `MapTemplate.T <= 0`.

### Social Prank Pattern (Track C)

`useFootle`/`useAntiFootle`/`useSnowBall`/`useHalloweenCard`/`useFestFootle` all share `applySocialPrank(ctx, args, rpcName, templateIDs, buildMessage)` in `friend_items.go`. The helper resolves the target by name, validates same-channel + same-map, consumes one item from `templateIDs`, sends `onDelCharactorSlot`/`onUpChaSlotStackNum`, and broadcasts `onExcludeRedMsg` to the scene. `buildMessage(src, target *Character) string` builds the per-item message body.

### Radar / NPC Locator (Track B)

`useRadar(npcName)` looks up NPCs via `gameData.GetNPCsByName` (filters `Fd > 0`), prefers same-map candidates over the first match, consumes one of `[1397, 1484, 1615]`, and replies with `onNpcPos([{name, posMapId, posX, posY}])`. Returns `onNpcPos(nil)` without consuming when no NPC matches. Whoever stands on a map that does not exist (200, where the original keeps bosses that are not out) is not found: the client gets `onNpcPos(nil)` and a note, and the radar stays.

### Item Type Stub Coverage

`internal/application/item/service.go` `phase4Stubs` covers types 510, 511, 514, 515, 517, 518, 519, 521, 522, 523, 524, 525, 527, 551, 552 — these emit `"loại vật phẩm <name> chưa được hỗ trợ"` and do **not** consume the item. Types 514, 522, 525 were added in this pass to prevent silent item destruction when the type has no real handler.

## Potion Healing System

Healing potion templates have `I1=I2=0` in the database. Heal amounts are hardcoded server-side in `internal/application/item/potion.go` to match the Flash client (`PortraitCanvas.as`). HP potions: template IDs 1, 2, 4, 110, 113, 321, 371, 1975 (300-9000 HP). MP potions: template IDs 158, 125, 126, 127, 322, 370, 1974 (300-7000 MP). The `applyItemEffect` function uses `GetPotionHealAmount()` to resolve heal amounts when I1/I2 are zero. The `fullHpRecoverByItem`/`fullMpRecoverByItem` RPCs consume multiple items from lowest to highest heal amount until HP/MP is full. The client sends item arrays with `{sid: itemDatabaseID, priority: healAmount - boundStatus}`.

## UseItem Effect Registry (Hybrid Architecture)

Item use effects are dispatched through a two-tier system in `internal/application/item/`. Each handler implements `CanHandle(tpl)` and `Apply(ctx, uctx, char, item, tpl)` returning an `ItemEffectResult`. The `UseContext` carries RPC parameters (targetType, targetID, petID, quantity).

Dispatch tiers:

1. **Type registry** (`typeHandlers[tpl.Type]`) — deterministic lookup by item template Type field
2. **Award table** (`awardEffectHandler`) — items with rows in `data.bag_contents`
3. **Fallback chain** — `boxEffectHandler` (UseType 1), `walletEffectHandler`, `buffEffectHandler`, `defaultEffectHandler`

### ItemTemplate `use_type` semantics

The Flash client uses `useType` first as a target-eligibility gate, not as the full item-effect dispatcher:

- character target accepts only `useType = 1` or `3`
- pet target accepts only `useType = 2` or `3`
- actual behavior after that still branches mostly by template `type` and a few special item IDs / RPC paths

High-confidence meanings:

- `1` = character-target usable
- `2` = pet-target usable
- `3` = usable on either character or pet
- `4` = not directly usable / material-style item

Observed examples only, not the authoritative meaning:

- `useType = 1` commonly appears on skill books, bags, gift boxes, and other direct character-use items
- `useType = 2` commonly appears on pet buffs and pet skill-book style items
- `useType = 3` commonly appears on consumables that can target either the player or a pet, including many healing/battle items

Server-side rule of thumb: treat `useType` as a coarse access gate, then let the shared UseItem registry decide the real effect from `type`, award rows, and any special-case handlers. Do not treat older documentation examples of `use_type = 10` as confirmed live client behavior.

Type registry (27 types mapped):

- 500=scroll, 501=potion, 502=food, 503=gem socket, 504=star stone, 505=skill book, 506=creature book
- 507=pet func, 508/509/550=quest item (delegates to award→giftBox→petBag), 512/513=pet equip
- 516=formula, 520=target item
- Phase 4 stubs (510,511,515,517,518,519,521,523,524,527,551,552): return "chưa được hỗ trợ"

Award table types: 12=pet, 19=equipment, 29=item, 30=currency (silver/gold/honor), 31=exp, 32=buff.

Gift box flow: `useItem` -> `itemMultitoSel` callback -> client opens MultiItemPanel -> user selects -> `selMultiItemByIdx` RPC -> server grants reward -> returns remaining count (0 = done).

Special item RPCs: `changeNameByCard`, `changeCharSex`, `useGoodCard`, `useWeddingBag`, `useRedBag`, `useIntimacyItem`.

Temp bag rewards: effect handlers can set `TempBagItems` in result, dispatched as `warnTemporaryBag` callback.

Research: `docs/research/2026-04-08_01_USEITEM_HYBRID_ARCHITECTURE_RESEARCH.md`

## Point items and bulk use

- `internal/application/item/effect_points.go` maps double-click items to the point amount their own text states (divine points, pet talent, natural energy, pet arena, rune exp, hero score, Ma Năng, explorer points, seal dust, obsidian, crystals, soul exp, medal exp). They used to be refused.
- `spirituality`, `soulExp` and `medalExp` are unknown to the client's `onAddMoney`, so they go out through `onUPP` plus a text note.
- Not done: 3815, 5343, 2796 (text gives no amount), merit items 1083–1086, 1453, 4134 (no merit balance on the server), 5967, 5968, 6612, 4905, 4906 (target unclear).
- `useMultiItem` (`use_multi.go`) merges every unit's grants and sends them; it used to drop everything but HP and MP. It stops at the first failure and consumes only the units that worked. Choice boxes are refused in bulk.

## Items without an effect, choice bags and heal amounts (2026-12-25)

- An item whose effect is not written is refused with `ErrCannotUseItem` and stays in the bag: scrolls (500), food (502), skill books (505) that taught nothing (`UseContext.BookLearned`), items used on another item (520), unknown types, and medicines (501) without a known amount. The player sees "Vật phẩm này chưa dùng được.". Write the effect in the type handler, never a handler that only consumes.
- `i1`/`i2`/`i3` of `item_template` are recipe ingredients, `n1`/`n2`/`n3` their counts. They are never heal amounts.
- Heal amounts: `potion.go` has the plain potions. `heal_amounts.go` has the brewed medicines that heal one target by level: 2425 (75 HP), 2426 (40 MP), 2428 (100 HP), 2429 (60 MP), 2681 (75 MP), each times the level, only in battle. The original does not say whose level; the owner's level is used. Everything else that works in a battle is in `battle-items.md`.
- Not written yet: medicines for three targets, for SP, with a percentage (2437, 2570) or with a buff.
- `ConsumeItemsByTemplateID` refuses amounts below one. A negative amount used to add items.
- `useGoodCard` (item 122 is the divorce card) takes nothing until its effect exists.
- `useIntimacyItem` (`intimacy.go`): 1302 and 1303 give 60 intimacy, 32 and 1315 give 660; roses (1303, 32) only to the other sex. `player.add_intimacy` raises the friend rows of both and the number of their marriage. Our rule: the receiver must be in the giver's friend list, because the number is kept there; the receiver need not be online.
- Choice bags (`choice_bag.go`): the bag is taken before the first reward and returned if the reward fails. The client keeps the place of every choice, so the server does too. The reward keeps the bind state of the bag.
- The rename card is not taken when the name is already in use.

## Skill book data corrected (2026-12-25, Phan's decision)

- Books 134 to 151 carried the description of the item before them. Each now names its own skill. The book names, classes and levels already matched `data_tbl_skill`.
- The required level follows the skill: 80 for 1414 to 1419, 1 for the couple books 1317 and 1727 (both were 30).
- Book 1415 "Tà Năng Kết Giới" teaches skill 3422, which is named "Kết Giới Tà Năng". Match it by id, not by name.

## Skill books, return charms, experience books, expansion books and food (2026-12-25)

- The original effect and length are in the `info` column of `item_template`; `description` is only flavour text.
- Skill books: `internal/application/skill/skill_books.go` maps 68 books to their first level skill. The book is the whole price. It stays when the skill is known, or the class or level is wrong.
- Return charms (`use_return_charm.go`): 11 charms, each to the town its text names. Refused in battle and when already there.
- Food and experience books (`effect_long_buff.go`): item to buff and length. Food counted in battles loses one per finished battle, won or lost (`buff/battle_count.go`, `combat/long_buffs.go`).
- Expansion books: 324 bank page (5 at most), 325 bag page (7 at most, six more than the first), 326 pet place (84 at most).
- Choices without an original source: a second use of the same buff adds to what is left; different foods run together; experience buffs since 30 Dec 2026 by Phan's rule: x1.5, x3 and x2 add up, x5 multiplies the sum, the two x4 foods still count only when higher. A buff running in battles refuses the same buff in time, and the other way round.
- Books 2274 and 2275 raise pet experience only (name, description and buff agree; `info` says both).
- Food 2424 and 3908 say "Hôn Mê", the client's name for sleep (property 19); 2422 and 3906 are the dizzy resistance (17).
- Still refused, no length in the data: 2675, 2676, 2677, 4152, 4153. Text and buff disagree: 3914 (5% or 10%), 2708 (40% or 50%). No numbers: 6269, 6270, 3741, 7054, 1681 to 1683, 1861, 1862. Food for pets needs buffs on pets, which do not exist: 2663 to 2668, 2670 to 2674, 2678 to 2680, 2703, 2713, 2714, 3476, 5001.
- Recipe scrolls 5042 to 5107 have no use, and no shop, quest or drop gives them.

## What a player can use, and what not yet (2026-12-25)

Counts come from the data; nothing here was tried in the running game. Server: c7e9400d and the commit "gem and diamond bags…" after it. Client: 0d7d1533.

| Kind | Server | client-web | Where |
|---|---|---|---|
| Bags whose text names all contents (about 270) | yes | yes | `data.bag_contents` |
| Pet bags with a stated quality (about 35) | yes | yes | `data.bag_contents` |
| Medals that give a title (214) | yes | yes | `title_items_data.go`; timed titles end by themselves |
| Money books and chests, experience chests | yes | yes | `effect_money_books.go`, `effect_exp_chest.go` |
| Pet medicine, energy, point reset, encounter books | yes | yes, pet ones ask which pet | `effect_medicine.go`, `encounter_books.go` |
| Transport, tracking, radar, rename, gender, cards on others | yes | yes, with a window for the name, map or yes | `client-web/src/game/special.ts` |

Rules that are ours, not from the original:

- 4190 may hold the wings (4191) by its text, but the original gives no odds, so only the pet comes out (25 Dec, evening).
- "Kim Cương cấp 1 to 5" is item 16 in colours 0 to 4, following the hole rules of the client text. Blue pets are quality 1.5, from the text of 4599.

Refused, item kept, because something is missing:

| Items | Missing |
|---|---|
| Random bags, keys (509), hammers, VIP, event and wedding bags | contents or odds, see `bags-without-contents.md` |
| Packages with "【Tốn Phí】" | the paid opening flow |
| Treasure map 313 | nothing gives it; the other maps: treasure-map.md |
| Food for pets | buffs on pets |
| Shape cards 1403, 1404, 2316, 2343, 2344, 2511, 4148 | changing the figure for others to see |
| Divorce card 122 | divorce |
| Hearts "Ma Tâm" 5375 and up | the heart bag |
| Fairy fruit 3390 to 3392, fairy skill books (521), fishing baits (515) | their systems |
| Foods that teach one pet a special skill (4191, 5938, 6584 and like) | "one of two skills" has no odds; belongs to the pet work |
| Honour, merit, fashion and reward points: 133, 2142, 1083 to 1086, 1453, 4134, 4155, 2792, 6612, 7219, 7220 | no such balance, or its effect is not built |
| 6797, 6861, 6974 | pet with an extra whose odds are not given |
| 3734, 5258, 6215, 7028 | a creature in the text that is not in the data |
| 5854, 5911, 5929, 5995, 6598, 6766, 6767, 7008, 7011, 3692, 2854, 1327, 1339, 1461, 1462, 1498 | one named thing is not in the data or fits several |

### Items with a time (71ccb22c)

`internal/domain/item/timed.go` lists the charms and tools that are used as often as wanted until their time is over: transport 1363, 2946, 1515, 2948 to 2950, 3722, 4941, 4942; seek 1482; track 1483, 2052; radar 1484, 1615; revive 1479; catching tools 1480, 1481; shape cards 1524, 1525. The end is the item property `t` (milliseconds), written when the item is made. A timed charm goes before a plain one. One whose time is over stays in the bag and does nothing. Mail makes the item anew, so its time starts again. No other thing with a `t` in the table runs out.

### Taken out of the game (e7ab1333)

Phan, 2026-12-25: Linh Long 2255, 2260, 2537, 2538 and Linh Lung 4015 to 4018. The list is `internal/domain/item/retired.go`; shops, quest awards (5052, 31613), the sign-in and the packer of client-web leave them out. Database rows and what players hold stay. The Saturday surprise of the sign-in had only 4015 and gives nothing until Phan names another item. On 2026-12-30 the owner added 5119 and 5120, the chests of Mật Bảo recipes of level 5 and 6, since every Mật Bảo is open. Only shops 98 and 115 sold them; no drop, quest, bag or gift gave them, and nobody held one.

### Words under the mouse in client-web

- The packer takes description, info, level and gold of items and gear from `supabase/seeds/`, not from the export: that one cuts texts at quotation marks (about 110 things) and has the old skill books.
- "Thời hạn" is shown only for the items in `timed.go`. Fashion shows no end, because it never runs out here.
- `materialLine` in `client-web/src/game/tips.ts`: the two number columns are a gem's number only for gems. Pet materials, handy bags and spirit books use them for other things.

### Clues for the treasure hunt

- 41 and 42 hold the identified maps 3388 and 3389. 313 is the super map, made of six pieces 314 at Thủ Thư Đông Huyền Thành.
- `docs/client/config/Language.as`: `CALLBACK_S[94]` "Chúc mừng {name} trong lúc đào kho báu đã may mắn nhận được {item} {num} cái.", `TREASURE_PANEL_U[0]` "Đào Kho Báu" (about line 7325).
- No list of rewards was found so far; `data_tbl_item_award` is empty.

## Shape cards

`application/item/shape_cards.go` holds figure and length of each card, `handlers/item/use_shape_card.go` uses them. The shape is stored by `SetPMTransform` (the same place as the daily VIP shape, so the last one wins) and shown with `onSetRes` to the whole map. Card 1402 brings the own figure back. Every shape goes through `handlers/buff/shape.go` (`Shapes`): it shows the figure, puts an icon with reason and time left into the row of buffs, tells the note, and ends the shape on time. The icon has no row in `character_buffs`; `application/buff/shape.go` makes it from the shape (number 2000000000, template 2730). A press on it asks and `delBuffClient` drops the shape free of charge, not in a fight; the card or the VIP right of the day is not given back. Cards 1524 and 1525 stay until their month is over.

- The lengths are those of the card texts. The table names no figure: they were found by the monster, NPC or costume of the same name, or by looking at the original pictures. Chosen by eye: 306 snowman (there are two), 2534 and 2542 pumpkins, 4148 Santa (the man's Christmas costume), 3991 (the two NPCs named Halloween), 2521 (creatures with `show_able` = 1).
- Left out: 3329 (no picture of an orange), 3542 to 3545 (stats not stated), 3553 (works on somebody else).
- The timer that ends a shape is set again at login. Changing the costume while in a shape keeps the shape.
- Pictures no table names are in `SHAPES` of `client-web/tools/pack/pack.ts`.

## Pet food

14 foods (`application/item/effect_pet_food.go`) go to the pet that is out. Strength: `domain/pet/food_buff.go`; storage: `player.pet_buffs` (one end for each row: a time or a number of battles; eating again adds to what is left). `enrichPet` adds them as skill bonuses, so the pet panel and every fight use them. Different foods count together, as for the character. "Điểm" of hit, dodge and critical resistance are points, as in both texts, although the buff rows have the percent flag.

Not usable: 2663, 2671, 2678, 2679, 2680 (no length stated). 2665 works since fights read the resistance to paralysis (9493f6c9).

## Trạng thái cửa sổ Kho, Thư, Giao dịch (25/12/2026)

- **Kho**: `client-web/src/ui/chestPanel.ts`, mở khi máy chủ gửi `initViewBankPanel`. Mới qua kiểm kiểu và test trang kho, chưa thử trong game.
  - Bản gốc hỏi trả vàng để mở trang khi kho đầy. Bản mới chỉ dùng Sách Mở Rộng Kho (324) có sẵn trong túi, vì `UseItemGold` với sách này báo thành công mà không làm gì.
  - Cần `bagPanel.ts` gọi `session.onTwice` khi nhấp đôi, và nhận món kéo từ ô 301 đến 450.
- **Thư**: máy chủ có sẵn (`mail.md`), client-web chưa có nút và cửa sổ. Thư giữa người chơi chỉ có chữ, đồ kèm chỉ từ hệ thống.
- **Giao dịch**: máy chủ có sẵn, client-web chưa có nút và cửa sổ. Cần làm trước khi mở:
  - So số lượng từng chồng lúc xác nhận với lúc khóa: hiện có thể tách bớt chồng đã khóa, đối phương nhận ít hơn số đã thấy.
  - Đổi câu từ chối tiếng Anh sang tiếng Việt, kiểm tra giao dịch dừng khi mất kết nối. Giao dịch pet chưa có.
- **Tách chồng**: món mới ghi ngay vào database, chồng cũ ghi sau tối đa khoảng 60 giây. Máy chủ sập giữa hai lần ghi có thể nhân đôi món. Chưa sửa.
- Bố cục gốc: `cd client-web && node tools/original/look.mjs MailManagerPanel MailPanel TradePanel`.

## Item data edited from the dashboard (2026-12-26)

- `public.save_game_data(subject, record, state, version, actor, reason)` writes a bag (`bag`), an item (`item`) or a piece of equipment (`gear`), checks it, and keeps the old and the new state in `public.game_data_history`. `undo_game_data` puts the state before one change back as a new change. A save names the newest change it has seen; an older one is refused as `stale`.
- Safe fields: name, description, info, price, stack, lock, sellable, level. `tradable` means the shop buys it, and the shop pays a quarter of `price`, never more than the cheapest silver price (`shop/sell.go`; that cheapest price is read once per server start).
- `bag_contents`, `data_tbl_item_template` and `data_tbl_equipt_template` notify the server on every change and are swapped whole (`internal/gamedata/reload.go`). To make another table live, check first that no service copies or indexes it at start, then add it to `liveTables` and give it the trigger `notify_table_change`.
- Names and descriptions in the client come from its packed files and change with the next pack.
- A bag whose reward fails after the first one was given is used up and logged ("bag opened only in part"); before, it stayed and could be opened again.
- 105 items and 3 pieces of equipment got readable text: broken letters, Chinese and Japanese rests, double spaces.
