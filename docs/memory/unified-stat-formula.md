# Unified Stat Formula (2026-04-23)

Creature template `life` still acts as a final max-HP percentage multiplier in the unified stat pipeline: `10000 = 100%`, `3500 = 35%`, and missing/non-positive values fall back to `100%`. Pet combat HP is no longer scaled by any `life` value.

All creature-based pets loaded from `TBL_CREATURE` now use the flat stat-growth rule: keep `growthScale = growBase + growRateAdd` without multiplying by level, and add `level - 1` to each raw `attStrength`, `attAgility`, `attStamina`, `attIntelligence`, and `attEnergy` input before the shared stat builder runs. Non-creature/default pet templates still use the original `(growRate + growRateAdd) * level` scaling path.

Pet, creature, and boss stats share one formula, `internal/domain/stats.BuildBaseStats(Profile)`. **Player characters have their own since 29 December 2026**, see below.

**Shared Coefficients (pets, creatures, bosses):**

- HP from stamina: 8.50
- MP from intelligence: 4.07; from energy/spirit: 5.75
- SP: fixed at 150
- Attack from strength: 1.90; from agility: 0.50
- MagicAttack from intelligence: 2.00; from energy/spirit: 0.60
- Defense from stamina: 2.57; from agility: 0.85
- MagicDefense from intelligence: 2.71; from energy/spirit: 4.60
- Hit from strength: 0.08; from agility: 0.05
- Dodge from agility: `sqrt(1 + agility x talent / 1000) - 1`, no growth, from the wiki of the Vietnamese players (since 29 December 2026; before it was 0.11 a point, which gave the boss Mehdi 975 dodge, now 198)
- Speed from agility: 1.70
- Critical from agility: none since 29/12/2026 (was 0.10; the client texts `GAMEPREDEF_S[9]`, `[513]` and `GUIDECANVAS_S[13]` name only speed, dodge and hit for agility). Critical comes from equipment, skills, buffs and `prop_critical`

**Characters (approved by Phan 29 December 2026):** `stats.BuildCharacterStats(CharacterProfile)` in `internal/domain/stats/character.go`. With t = points x class talent / 1000:

| Stat | Formula |
|---|---|
| HP | 20 + 10 x stamina t |
| MP | 5 + 1.5 x intelligence t + 4 x energy t |
| Attack | 3 x strength t + 2 x agility t |
| Magic attack | 3.75 x intelligence t + 1 x energy t |
| Defence | 4 x stamina t |
| Magic defence | 3 x intelligence t + 4 x energy t |
| Hit | 100 + 0.14 x strength + 0.09 x agility, bare own points, no talent |
| Dodge | 0.11 x own agility t |
| Speed | 100 + 1 x agility t |
| Critical | none from agility |

"Own" leaves out strength and agility added by `ApplyEquipmentBonuses` (gear and every other bonus): `Character` keeps those in `gearStrength` and `gearAgility`, so any later recalculation leaves them out too.

Source: character windows of play.mafapthuat.lol which Phan named the standard, a level 87 hunter and a level 53 knight without gear, points added one attribute at a time; the tests in `character_test.go` hold those numbers. The class talents of our data equal those two classes; the other four classes have no window yet. A character without class talents gets only the start values. `ClassApt*` (class talent) stays separate from distributed `Apt*` points.

Not settled by the windows: the start values. The knight's MP fits a start of 0 instead of 5, and the knight's speed a start near 60 instead of 100. Pets grow by other numbers in the windows (Đại Thánh Chí Tôn); their formula is not known yet.

**Pets:** `Pet.RecalculateStats()` reads `attStr/aptStr` from the CreatureData map. `Strength = attStr + AptStrengthEx + equipBonuses`. `AptStrength = aptStr` uses the same per-mille shared-engine scaling (`/1000`). `GrowthScale = (GrowRate + GrowRateAdd) * Level`. `AptStrengthEx` and similar Ex fields remain additive raw attribute bonuses.

**Creatures:** `CalculateCreatureStats()` sends `att_*` and `apt_*` directly into `stats.BuildBaseStats()`, and creature aptitude also uses per-mille scaling (`effective_attr = att + att * apt / 1000`) before growth/coefficients are applied. `GrowthScale = max(1, GrowBase)`. `SeedHP = normalizeCreatureLife(Life) + level*20`. `PropHit`, `PropSpeed`, `PropDodge`, and `PropCritical` stay as additive direct overrides via `Profile.Prop*`.

**Bosses:** Follow the creature flow via `CalculateCreatureStats`; no separate boss multiplier was introduced.

References:

- Plan: `docs/plans/2026-04-23_01_UNIFIED_STAT_FORMULA_PLAN.md`
- Research: `docs/research/2026-04-22_02_ATTRIBUTE_POINT_BASE_STAT_FORMULA_RESEARCH.md`
