# Equipment Modifications

## Rules since 25 Dec 2026 (replaces the older notes below where they differ)

Source: `Language.EQUIPTFUNCPANEL_S` (S37 to S101). The handlers share `handlers/item/gear.go`; the rules are in `application/item/refine.go`. Every call takes gear from the bag or worn, never from the bank; wings and magic weapons are refused. Silver and materials are taken before the roll, nothing is taken on a refusal, and worn gear refreshes stats at once.

**Wearing binds (29 Dec 2026):** gear of the player becomes bound when it is put on and stays bound when taken off (`EquipItem`); the client learns it through `onChangeEquiptInst`. Source: Phan, who played the original; the client files only show the words "Đã khóa" and "Chưa khóa" and name no rule. Gear of pets is unchanged.

| Call | Needs | Result |
| --- | --- | --- |
| `changeLevel` | bound, purple or better, three materials of one level, `reqLevel² × 10` silver of the next item | same item id and place; gems, holes, signature and stars stay. Level 4: purple, star -1. Level 5: best purple, orange keeps its quality. Level 6 (item level 61 up): orange, best orange stays. Worn gear is refused when the player cannot wear the next level |
| `changePrefix` | bound, purple or better, level 5 or 6 | paid at the offer; level 5 costs one star, level 6 none; `sureChangePrefix` puts on exactly what was shown |
| `changeSoul` | bound, best purple or better, a template with a soul | a part change never lowers the value |
| `changeElement`, `changeBind` | bound, one material of level 5 or 6, 30000 silver | bind values go from 0 to `BindPropNum × quality factor` |
| `changeName` | bound, purple or better, one level 4 material or better | 10000 silver of the chosen kind |
| `starOne`, `starAll` | star stones | the rate is that of the star aimed at (`EQUIPT_STAR_SUCCESS[star + 1]`); buff 3263 uses the luckier table of the client; a bound stone binds the gear |
| `jewelSet`, `jewelDel` | | a bound gem binds the gear; removal costs 20% of the gem price in gold and needs a free bag place |
| `jewelDelAll` (ours, Phan 30 Dec 2026) | | all gems at once for the sum of the same prices; gold and bag room are checked for all first, so it is all or none; answers `{flag, num, refused: "gold" or "bag"}` |
| `equResolve` | green or better, in the bag | recipe materials, bound, one level below the ones that make it: green 1, blue 2, purple 3, best purple 4, orange 5, never 6 (Phan, 25 Dec 2026) |

Which gear each tab takes (client `ItemSlotEquFunc`): player tabs kinds 1 to 4 and 12, magic weapon tabs kind 8, pet tabs kind 9. The server checks the same in `carriedGear`, `starGear` and `bagPetEquip`: no holes, gems or stars on costumes (11) and flyers (10), nothing from the bank. `equResolve` refuses gear without a recipe, because it would vanish for nothing.

Gems on gloves, costumes and flyers, checked on 29 Dec 2026 because Phan remembers all three: gloves yes, the other two no. The tip of the original client writes "Không thể đục lỗ, không thể khảm nạm" on costumes, flyers and magic weapons (`TipEquip.as`, `TIPEQUIP_S[37]`), its slot refuses kinds 10 and 11, and the highest number of gems the game names is 130 = 13 pieces of 10 holes (achievement 1041, title 119), which is the 12 pieces and the glove. No outside source says otherwise. The gear list beside the panel shows kinds 1 to 4 only, so a glove is dragged from the normal bag. `aggregateGemStats` counts gems on every kind, so opening it needs only `panelGearKinds` and the tip of `client-web` (`game/tips.ts`), if Phan wants it.

`petEquLevelUp` and `petEquModColor` need bound pet gear, as S[88] and S[89] say.

Each level 5 gem, the highest level, gives 1% max HP on top of its own property. Crafted gear starts with 1 to 4 holes (odds 40/30/20/10, estimate).

`magicWeaponResolve` also takes the gift bags of secondary magic weapons (3849 to 3858, 4905 to 4907): the whole stack turns into one Thâm Lam Tinh per bag, since one bag holds one weapon and one weapon gives one stone.

Still missing: buying Bụi Vô Hạn (4841) with gold during sublimation (`onValidateSublime`, `onValidateSublimePet`), because no source gives its price.

`equipOn` changes places with the worn item, so a full bag does not stop it; gear in the bank cannot be worn.

Decided by Phan on 25 Dec 2026: durability stays as it is and never goes down (`ReduceDurability` has no caller). Timed gear, mostly costumes and flyers, never expires: unlocked fashion is for ever, although the item tip shows a date.

## Change Soul Modes (Full vs Partial)

Research: `docs/research/2026-04-03_01_CHANGE_SOUL_FEATURE_RESEARCH.md`

The client sends `changeSoulRadioGroup.selectedValue` as `args[2]` (1=full change, 2=partial change). The server previously treated this as a material quantity, which accidentally gave correct cost/material consumption but never distinguished the two modes.

Fixed in `internal/presentation/rtmp/handlers/item/change_soul.go`:

- **Mode 1 (Full change)**: 1 Soul Stone + 50k silver. Re-rolls both attribute type AND value. Returns type `"1"` response, stores pending, waits for `sureChangeSoul` confirmation. Response fields: `ap`/`apn` = current (old), `apro`/`apropnum` = new.
- **Mode 2 (Partial change)**: 2 Soul Stones + 100k silver. Keeps existing attribute type, re-rolls value only. Auto-applied immediately. Returns type `"2"` with comparison fields: `apro` = new value, `apropnum` = old value, `apropnu` = old value.
- **Range of a roll** (31 Dec 2026, approved by the owner, official page https://mc.lezi.com/info.php?id=1743): attack and magic attack 8 to 14, physical and magic cut 8 to 14, cut of all damage 5 to 8, HP 10 to 16, crit and pierce 3 to 6, whatever the template says. Older gear keeps its number until it is rolled again. The cut of one kind is a plain cut (passed by a piercing blow, 75% at most), the cut of all damage a final cut.
- **First activation** (no existing soul): Falls through to full change flow regardless of mode.

Soul stone materials by equipment required level: 1659 (level 1-60), 1660 (61-80), 1661 (81-100), 1662 (101+).

## Change Bind (Locked Attribute Change)

Research: `docs/research/2026-04-03_02_CHANGE_BIND_FEATURE_RESEARCH.md`

Handler: `internal/presentation/rtmp/handlers/item/change_bind.go`. RPCs: `changeBind`, `sureChangeBind`.

Re-rolls `bindMainPropNum1` and `bindMainPropNum2` on equipment. Cost: 30,000 silver + 1 material (from `equipTpl.RequireItem2`). Preview-confirm flow like changeElement.

Response: `{f, ii, n, b1 (old bind1), b11 (new bind1), b2 (old bind2), b12 (new bind2), mainProp1, mainProp2}`. Client compares old vs new for each prop (UP/DOWN/EQUAL).

Confirm response uses `"f": "sure"` (string, not `"true"`). Reject returns `"f": "false"`.

## Equipment Disassemble (Phân Giải)

Research: `docs/research/2026-04-03_03_EQUIP_RESOLVE_FEATURE_RESEARCH.md`

Handler: `internal/presentation/rtmp/handlers/item/resolve.go`. RPC: `equResolve(equipmentID, passwordMD5)`.

Destroys equipment and returns crafting materials (all bound). Requirements: `colorCode >= 1`, not currently equipped, secondary password verified. Returns materials from template `requireItem1/2/3` + `requireNum1/2/3`.

Material level: see the rules table at the top.

Response: truthy = success, falsy = failure. No preview-confirm flow.

## Equipment Star Upgrade System

Research: `docs/research/2026-04-03_04_STAR_UPGRADE_FEATURE_RESEARCH.md`

Handler: `internal/presentation/rtmp/handlers/item/star.go`. RPCs: `starOne`, `starAll`, `getStarNum`.

Uses Thăng Tinh Thạch (Star Stones, template ID 5) to increase equipment star level 0-10.

### Star Success Rates

`rate = EQUIPT_STAR_SUCCESS[currentStar] * stoneCount / 5`

| Star | Base Rate (5 stones) |
| ---- | -------------------- |
| 0→1 | 100% |
| 1→2 | 100% |
| 2→3 | 100% |
| 3→4 | 90% |
| 4→5 | 80% |
| 5→6 | 70% |
| 6→7 | 60% |
| 7→8 | 50% |
| 8→9 | 30% |
| 9→10 | 30% |

### Failure Penalty

Star 0-7 failure: star stays the same. Star 8+ failure (upgrading to 9 or 10): star drops to 0.

### Star Stat Multiplier

`EQUIPT_STAR_NUM = [1, 1.1, 1.21, 1.33, 1.46, 1.61, 1.77, 1.94, 2.14, 2.36, 2.6]`

Applied to `mainPropNum1` and `mainPropNum2` ONLY during stat aggregation in `equip_stats.go`. Formula: `displayedValue = floor(basePropNum * EQUIPT_STAR_NUM[starLevel])`. Secondary props, bind props, gems, and set bonuses are NOT multiplied.

### upgradeNum DTO Field

The Flash client reads `inst.upgradeNum` (not `starLv`) for star level display in tooltips (`TipEquip.as`, `TipCre.as`). The item DTO now maps `upgradeNum = StarLevel`. The gdc helper prioritizes `starLv → upgradeNum` over `enchantLv → upgradeNum`.

### RPC Protocol

`starOne(stoneCount, equipmentID, stoneItemID)` — single attempt.
`starAll(stoneCount, equipmentID, maxTarget, stoneItemID)` — loop until target/failure/out of stones.
`getStarNum(equipmentID)` — returns int.

Response: `{equSlotId, starSlotId, num (remaining stones), starNum (new star level), flag (success bool)}`.

## Equipment Tier Upgrade (changeLevel)

Research: `docs/research/2026-04-02_01_CHANGE_LEVEL_EQUIPMENT_UPGRADE_RESEARCH.md`

Status: Researched, handler file exists at `internal/presentation/rtmp/handlers/item/change_level.go`.

RPC: `changeLevel` replaces equipment with the next-tier template via `nextEquTid`.

Request: `{e: equipID, i1: {flag, idx}, i2: {flag, idx}, i3: {flag, idx}}` where `flag=false` means idx is instance ID, `flag=true` means idx is temp bag slot.

Cost: `(reqLevel * reqLevel) * MONEY_EQUFUNC_MAKE` where `MONEY_EQUFUNC_MAKE = 10`.

Flow: Load equipment → verify `nextEquTid > 0` → load next-tier template → resolve 3 materials → validate color matching (all same tier) → deduct silver → consume materials → delete old equipment → create new equipment in same slot → send callbacks. If equipped, must also refresh HP/MP, stats, equip active list, appearance, and element state.

Response: success `{f: true, e: oldID, i: newID, n: equipmentDTO, sid: slotID}`, failure `{f: false}`.
