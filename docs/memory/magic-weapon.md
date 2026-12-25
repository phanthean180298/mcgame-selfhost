# Magic Weapon (Thần Khí / Divine Artifact) System

A parallel equipment layer at slot positions 15–20: **1 Main MW** (position 15, class-bound via template `req_class_id`) plus **5 Sub MW** (positions 16–20, class-agnostic). Player must reach level 50 to open the MWCanvas tab on the character panel (`CHARACTORPANEL_S[62]`). MW items live in the same `player.character_items` table as ordinary equipment (`item_type=2`), distinguished by template `kind=8` and `type=800` (main) or `type=801` (sub). All MW-specific runtime data is stored in the existing `properties` JSONB column — no new schema.

**Key fields stored in `properties`:** `mainProp1/2`, `mainPropNum1/2`, `prop1/2`, `propNum1/2`, `t1`–`t10` (skill IDs), `flag` (JSON: sub-MW carries `succ0/succ1/succ2`; main-MW carries `flagStr` for stage). The `star_level` column doubles as `upgradeNum`. The `is_bound` column maps to `binded` (required for upgrade, prop reset, trans).

**Stone item types:**
- `510` Thâm Lam Tinh — repair durability
- `511` Thâm Hồng Tinh — skill reset
- `514` Hoán Thần Thạch — main-MW property transfer
- `519` Tinh Hồn Thạch — main-MW prop reset (5 per roll)
- `522` Pha Lê Thần Giới — Vòng 7 → Vòng 8 stage promotion
- `3740` Đá Tẩy Luyện — sub-MW succinct refinement

**Stat formulas (`internal/application/magicweapon/formulas.go`):** main MW HP and Speed scaling come from per-level `MW_HP_GROW_MAP` (1× → 115.8× over upgradeNum 0–20) and `MW_SPEED_GROW_MAP` (1× → 54.5×). Other prop types use a flat 1× multiplier. Sub-MW succinct slots add a flat per-tier bonus from `SUB_MW_*_GROW_MAP` (0/4/12/24%).

**Skills (`useEnv = 5` on TBL_SKILL):** only the main MW (slot position 15) carries skills. Up to 10 t-slot skills (`t1`–`t10`) plus a base skill from the template's `artifact_skill` field (pipe-delimited; index 0 is the always-present base). When a main MW is equipped (`internal/presentation/rtmp/handlers/item/equip.go:EquipOn`), `MWSkillGranter.GrantOnEquip` reads the t-slots + base skill and calls `skillService.GrantSkillUnchecked` for each. On unequip / resolve / trans, `RevokeOnUnequip` removes them via `skillService.RevokeSkillBySID` (filtered by `useEnv=5` to avoid stripping unrelated skills sharing an ID). The handler then pushes `onMWeaponSkillUpdate(skillList, true)` so the Flash SkillManager rebuilds its MW tab. Skill reset (`magicWeaponResetSkill`) revokes the old slot's skill and grants the newly rolled one in-place.

**Sub-MW succinct (tẩy luyện):** `succinctMW(equipID, lockArr[3], autoBuy)` rolls new props for unlocked slots from `ACTIVATE_MW_PRO` (per-prop value range), keeping locked slots intact. Result is held in `pendingSuccinct[charID]` (not persisted) and returned for client preview. `onSureSuccinctMW(confirm=1)` applies → writes `flag` JSON. `confirm=-1` discards. Each roll consumes 1 Đá Tẩy Luyện (item 3740). `activateMWPro(equipID, propIndex 0..2)` activates a fresh succinct slot for 20 gold; sequential gating (slot 1 requires slot 0 first).

**Repair (`magicWeaponRepair`, `magicWeaponAllRepair`):** restores `Durability` to `MaxDurability` per equipped MW, consuming 1 Thâm Lam Tinh per item. All-repair pushes `onAddCharactorSlot` per repaired item but only one `SendStatRefreshUPP` after the batch.

**Push pipeline:** all MW mutations that change an equipped item run the same dual-push as the existing equipment pipeline (`change_level.go`, `jewel.go`): `onAddCharactorSlot` (item DTO) + `utils.SendStatRefreshUPP` (player stat refresh via element/maker-set/equip-bonus aggregation, emits `onUPP`). MW-specific extra pushes `onMagicWeaponResetProp` (preview), `onMWeaponSkillUpdate` (skill changes), and `updateMWResetView` (post-apply) layer on top — they never replace the standard pair.

**Code organization:**
- Domain: `internal/domain/magicweapon/` — constants, property keys, `SubFlag`/`MainFlag` JSON, accessors that operate on `*item.Item`
- Application: `internal/application/magicweapon/` — `service.go` core + per-RPC files (`upgrade.go`, `repair.go`, `skill.go`, `stage.go`, `resetprop.go`, `resolve.go`, `trans.go`, `succinct.go`, `activate.go`), `formulas.go` (grow maps, thresholds), `skill_grant.go` (MWSkillGranter wired into item handler)
- Presentation: `internal/presentation/rtmp/handlers/magicweapon/` — one file per RPC slice, plus shared `handler.go` with `pushItemUpdate`, `pushItemDelete`, `pushMWSkillUpdate`, `refreshStats`, `reloadChar` helpers
- Wiring: `cmd/gameserver/main.go` instantiates `appmagicweapon.Service` + `SkillGranter`, wires `mwHandler` into the dispatcher and `itemHandler.SetMWSkillGranter` + `SetMWSkillUpdatePusher` so the equip/unequip RPC fires the grant/revoke hook.

References:
- Research: `docs/research/2026-04-27_01_MW_DIVINE_ARTIFACT_RESEARCH.md`, `docs/research/2026-04-27_03_MW_VONG_FIELD_RESEARCH.md`
- Plan: `docs/plans/2026-04-27_01_MW_DIVINE_ARTIFACT_PLAN.md`

## Stone ids (fixed 2026-12-23)

510, 511, 514, 519 and 522 are item **types**. The template ids are 2330, 2331, 2356, 3228 and 4758, and `internal/domain/magicweapon/constants.go` holds the template ids. Before the fix the stones were never accepted, and dismantling gave template 510, a "Túi Quà Thẻ Kim Cương" gift box.

## Refining and stats (24 Dec 2026, replaces the older notes above)

- **Locks**: `lockArr[i] == true` means the line stays or is not opened. The code used to reroll exactly those.
- **Cost**: one Đá Tẩy Luyện per opened line plus one per locked line; the VIP roll makes ten options at ten times the cost. With `autoBuy` each missing stone costs 5 gold.
- **VIP roll**: the options go to `showVipSuccinctPanel` (`eid`, `oldPro`, `resultArr.vip0..9`); `onSureSuccinctMW(1, index)` keeps one. VIP level above 0 is required.
- **Rules**: `application/magicweapon/refine_rules.go`. Color odds 50/30/18/2 are a guess. Every line at its maximum gives the weapon one star (`star_level`), which adds 4/12/24% to its lines.
- **Stats**: `application/item/magic_weapon_stats.go` counts what the tooltip shows (`domain/magicweapon/grow.go`). Before, the main weapon used the equipment star factor and refined lines gave nothing.
- Every changing call runs alone and pushes the used stone stack and the spirit points.

## Actions on the main weapon (25 Dec 2026)

Sources: client `GamePredef` (`SPIRITUALITY_COST`, `ARTIFACT_QUALITY`), `EquiptFuncPanel.as`, `TipEquip.as`, `Language.as` `EQUIPTFUNCPANEL_S` 90 to 96, 112, 144, and `TBL_ARTIFACT`, `TBL_PLAN`. Rules: `domain/magicweapon/rank.go`.

| Action | Rule |
|---|---|
| Rank (Vòng) | Share of the template numbers: rank 1 = 30% to rank 7 = 90%, rank 8 = 200%. Shops, gifts and quests give the rank as `quality`; new weapons roll numbers inside it (`item/weapon_rank.go`). A grant without a quality still gets the full template numbers. |
| Level up | Main and bound only, `SPIRITUALITY_COST[next level]`, character level 100 from level 16. Changes level and color only. Color: 0-3 white, 4-6 green, 7-9 blue, 10-12 purple, then orange. |
| Rank 8 | `TBL_ARTIFACT` is the table of the 50 charges, **not** of the levels. Needs bound, level 20 and both numbers at the top of rank 7. Each charge pays its row (Pha Lê Thần Giới and spirit) and succeeds at `rate`%. |
| Reset | 5 Tinh Hồn Thạch and 40000 spirit; rolls between rank 1 and the top of rank 7, then the player accepts or not. |
| Transfer | Same template, target lower; 1 Hoán Thần Thạch and 10% of the spirit price of the source level. |
| Dismantle | Main: 40% of the spirit spent on levels and one Thâm Lam or Thâm Hồng Tinh. Sub: one Thâm Lam Tinh. A worn weapon needs a free bag slot. |
| Skill reset | Positions 2 to 4 draw a level 1 skill from pools `7-2`, `7-3`, `7-4` of `TBL_PLAN` (type 7), only over a growing skill that is already there. |

**No source, estimated:** reset odds (even over the range), stone of a main dismantle (half and half).

**No source, not done:** how much a failed charge adds to the next chance (`stageAdd` is read, never raised); when a weapon learns its growing skills and how they level; skills of sub weapons (pools `7-11` to `7-25`) have no effect; dismantling gift bags of sub weapons (third argument 1); the birthday event chances.

Weapons changed before this date keep their numbers, which may be too high: every level used to copy a row of the rank 8 table.
