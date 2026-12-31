// Open-sourced by BaoLT

// Damage calculation utilities for combat system.
// Implements dodge, defense penetration, damage enhancement/reduction, critical hits.
// Supports counter-attack checks, EXP/money rewards, turn ordering, and target selection.
// Defence is weighed against four times the attack of the attacker (magic attack for magic): attack x 4 attack / (4 attack + defence),
// for characters, pets and monsters alike. Fitted on 55 plain blows of characters and pets measured on play.mafapthuat.lol, 53 of
// them within the 10% that a blow varies; the official page says in words only that defence depends on the attack of the opponent
// (https://mc.lezi.com/info.php?id=1743). Four is a fitted number, monsters and magic were not measured. Approved by Phan on
// 31 December 2026 for all three. Table: docs/research/2026-12-31_02_CONG_THUC_SAT_THUONG_RESEARCH.md.
// Chain and counter use their whole chance up to 100%: the client names no limit. The strength of the extra blow is self-made.
// CriticalBlow is how many times a plain blow a critical one is: the guide of the original says twice (https://mc.lezi.com/info.php?id=1743).
// Extra critical damage is added to that number and does not multiply it (20% gives 2.2): reference folder of Phan, approved on 30 December 2026.
// The Marksman has 2.5 where all others have 2, at every level and without a passive: reference folder of Phan (Tỉ_Lệ_Bạo), approved
// on 30 December 2026. CriticalMore holds the difference.
// The level of the attacker alone raises no damage: the 2% a level of the old source was self-made and Phan had it removed on
// 30 December 2026. Only the gap between the two levels counts, see level_gap.go.
// AttackScale keeps the hits of the bosses of the handbook at what was measured, see handbook_boss.go; all others have none.
// The place of a fighter changes no damage and the level of a healer adds nothing: the original names no such number.
// Critical blows have no limit below 100%: a guide of the original speaks of 70% and more (http://www.lequ.com/mlxt/201010/7943.html).
// Which element beats which follows the texts of the client (Language.as, GAMEPREDEF_S 249 to 254): light beats dark; dark beats
// wind, earth, water and fire, and these four beat light; wind beats earth, earth beats water, water beats fire, fire beats wind.
// The texts call light against dark very large and dark against the four small, without numbers, so all pairs share the two
// self-made sizes. The client also says that no element at all is weaker than any element (248): not applied, players have none.
// A blow that pierces passes the defence and the plain cut (ReduceHurt), never the final cut (PraDef): reference folder of Phan,
// approved on 29 December 2026. A state that makes immune is no cut at all: it takes the whole blow away afterwards (absorb).
// The kind of a pet or a monster against another kind changes the damage too, see kind_advantage.go.
package combat

import (
	"math"
	"math/rand"
	"slices"

	"mcgame-server/internal/domain/skill"
)

const (
	RowFront  = 0
	RowMiddle = 1
	RowBack   = 2

	MaxDodgeChance       = 0.5
	MaxCritChance        = 1.0
	MaxReduceHurtPercent = 0.75
	MaxTriggerChance     = 1.0
	ComboDamageMulti     = 0.6
	CounterDamageMulti   = 0.5
	BaseCriticalDamage   = 150
	CriticalBlow         = 2.0
	MarksmanCriticalMore = 0.5
	strongElementMulti   = 1.25
	weakElementMulti     = 0.75

	attackAgainstDefense = 4.0
)

type DamageResult struct {
	Damage           int
	IsCritical       bool
	IsMiss           bool
	IsBlocked        bool
	IsDefied         bool
	IsDeathSave      bool
	IsKill           bool
	IsCounter        bool
	IsCombo          bool
	CounterDamage    int
	State            map[string]interface{}
}

func criticalDamageBonus(totalOrBonus int) int {
	if totalOrBonus >= BaseCriticalDamage {
		return totalOrBonus - BaseCriticalDamage
	}
	return totalOrBonus
}

func criticalDamageMultiplier(totalOrBonus int) float64 {
	return CriticalBlow + float64(criticalDamageBonus(totalOrBonus))/100.0
}

func CalculateDamage(attacker, defender *Participant, sk *skill.SkillTemplate) *DamageResult {
	return CalculateDamageWithAccuracy(attacker, defender, sk, 1)
}

func CalculateCounterDamage(defender, attacker *Participant) *DamageResult {
	return CalculateDamage(defender, attacker, counterSkill(defender))
}

func CheckCombo(attacker *Participant) bool {
	comboChance := clampFloat(attacker.Combo/100.0, 0, MaxTriggerChance)
	return rand.Float64() < comboChance
}

func CheckCounter(defender *Participant) bool {
	counterChance := clampFloat(defender.Counter/100.0, 0, MaxTriggerChance)
	return rand.Float64() < counterChance
}

func CalculateHealing(caster *Participant, sk *skill.SkillTemplate) int {
	if sk.SkillType != skill.SkillTypeHeal {
		return 0
	}

	baseHeal := float64(sk.BaseDamage)
	bonus := float64(caster.MagicAttack) * sk.Multiplier
	heal := baseHeal + bonus

	variance := 0.9 + rand.Float64()*0.2
	heal *= variance

	return int(heal)
}

const ExpPerLevel = 10

func CalculateExpReward(playerLevel int, enemies []*Participant) int64 {
	var totalExp int64

	for _, enemy := range enemies {
		if enemy.IsNPC && !enemy.IsAlive {
			baseExp := int64(enemy.Level * ExpPerLevel)
			if enemy.ExpReward > 0 {
				baseExp = int64(enemy.ExpReward)
			}

			levelDiff := enemy.Level - playerLevel
			var modifier float64
			if levelDiff > 0 {
				modifier = 1.0 + float64(levelDiff)*0.05
				if modifier > 1.5 {
					modifier = 1.5
				}
			} else if levelDiff < 0 {
				modifier = 1.0 + float64(levelDiff)*0.1
				if modifier < 0.1 {
					modifier = 0.1
				}
			} else {
				modifier = 1.0
			}

			totalExp += int64(float64(baseExp) * modifier)
		}
	}

	return totalExp
}

func CalculateMoneyReward(enemies []*Participant) int64 {
	var totalMoney int64

	for _, enemy := range enemies {
		if enemy.IsNPC && !enemy.IsAlive {
			totalMoney += int64(enemy.Level * 5)
		}
	}

	return totalMoney
}

func GetTurnOrder(participants []*Participant) []*Participant {
	alive := make([]*Participant, 0)
	for _, p := range participants {
		if p.IsAlive {
			alive = append(alive, p)
		}
	}

	for i := 0; i < len(alive)-1; i++ {
		for j := i + 1; j < len(alive); j++ {
			if alive[j].Speed > alive[i].Speed {
				alive[i], alive[j] = alive[j], alive[i]
			}
		}
	}

	return alive
}

func SelectRandomTarget(battle *Battle, side Side) *Participant {
	targets := battle.GetAliveParticipants(side)
	if len(targets) == 0 {
		return nil
	}
	return targets[rand.Intn(len(targets))]
}

func SelectWeakestTarget(battle *Battle, side Side) *Participant {
	targets := battle.GetAliveParticipants(side)
	if len(targets) == 0 {
		return nil
	}

	weakest := targets[0]
	for _, t := range targets[1:] {
		if t.CurrentHP < weakest.CurrentHP {
			weakest = t
		}
	}
	return weakest
}

func CalculateDamageWithPosition(attacker, defender *Participant, sk *skill.SkillTemplate, accuracyModifier ...float64) *DamageResult {
	accMod := 1.0
	if len(accuracyModifier) > 0 && accuracyModifier[0] > 0 {
		accMod = accuracyModifier[0]
	}

	result := CalculateDamageWithAccuracy(attacker, defender, sk, accMod)

	if result.IsMiss {
		return result
	}

	if result.Damage < 1 {
		result.Damage = 1
	}

	return result
}

func CalculateDamageWithAccuracy(attacker, defender *Participant, sk *skill.SkillTemplate, accuracyModifier float64) *DamageResult {
	result := &DamageResult{}

	dodgeChance := 0.0
	if !isMagic(sk) {
		dodgeChance = float64(defender.Dodge-attacker.Hit) / 100.0
	}
	if accuracyModifier < 1.0 && accuracyModifier > 0 {
		dodgeChance += (1.0 - accuracyModifier)
	}
	dodgeChance = clampFloat(dodgeChance, 0, MaxDodgeChance)

	if rand.Float64() < dodgeChance {
		result.IsMiss = true
		result.Damage = 0
		return result
	}

	isMagic := isMagic(sk)

	var baseDamage float64
	var defense float64
	if isMagic {
		baseDamage = float64(attacker.MagicAttack) * sk.Multiplier
		defense = float64(defender.MagicDefense)
	} else {
		baseDamage = float64(attacker.Attack) * sk.Multiplier
		defense = float64(defender.Defense)
	}
	baseDamage += float64(sk.BaseDamage)
	baseDamage *= attacker.attackScale()

	result.IsDefied = rand.Float64()*100 < attacker.Defy-defender.ResiDefy
	if result.IsDefied || defense < 0 {
		defense = 0
	}

	damage := baseDamage * defenseReduction(attacker, defense, isMagic)

	raised, finalCut, cut := attacker.EnhPhyHurt, defender.PraDef, defender.ReduceHurt1
	if isMagic {
		raised, finalCut, cut = attacker.EnhMagicHurt, defender.PraMagDef, defender.ReduceHurt2
	}
	if result.IsDefied {
		cut = min(cut, 0)
	}
	damage *= max(0, 1+(raised-finalCut)/100)
	damage *= 1 - clampFloat(float64(cut)/100, 0, MaxReduceHurtPercent)

	critChance := float64(attacker.Critical) / 100.0
	critResist := defender.ResiCritical / 100.0
	effectiveCritChance := clampFloat(critChance-critResist, 0, MaxCritChance)

	if rand.Float64() < effectiveCritChance {
		result.IsCritical = true
		critMultiplier := criticalDamageMultiplier(attacker.CriticalDmg) + attacker.CriticalMore
		damage *= critMultiplier
	}

	if damage < 1 {
		damage = 1
	}

	elemMod := getElementModifier(attacker.Element, defender.Element) * equipmentElementModifier(attacker, defender)
	damage *= elemMod * (1 + kindPoints(attacker, defender)/fullChance) * levelGapFactor(attacker, defender)

	if attacker.DamageScale > 0 {
		damage *= attacker.DamageScale
	}

	variance := 0.9 + rand.Float64()*0.2
	damage *= variance

	result.Damage = int(math.Round(damage))
	return result
}

func (p *Participant) attackScale() float64 {
	if p.AttackScale > 0 {
		return p.AttackScale
	}
	return 1
}

func defenseReduction(attacker *Participant, defense float64, isMagic bool) float64 {
	if defense <= 0 {
		return 1
	}
	own := attacker.Attack
	if isMagic {
		own = attacker.MagicAttack
	}
	weight := attackAgainstDefense * max(0, float64(own))
	return weight / (weight + defense)
}

func getRow(position int) int {
	_, y := PositionToGridCoords(position)
	if y == 0 {
		return RowFront
	} else if y >= BattleGridHeight-1 {
		return RowBack
	}
	return RowMiddle
}

func GetRowForSide(position int, side Side) int {
	_, y := PositionToGridCoords(position)

	if side == SidePlayer {
		if y == 0 {
			return RowFront
		} else if y >= BattleGridHeight-1 {
			return RowBack
		}
		return RowMiddle
	}

	if y == BattleGridHeight-1 {
		return RowFront
	} else if y == 0 {
		return RowBack
	}
	return RowMiddle
}

func AssignBattlePositions(battle *Battle) {
	playerPositions := []int{0, 1, 2, 3, 4, 5, 6, 7, 8, 9}
	enemyPositions := []int{10, 11, 12, 13, 14, 15, 16, 17, 18, 19}

	playerIdx := 0
	enemyIdx := 0

	for _, p := range battle.Participants {
		if p.Side == SidePlayer {
			if playerIdx < len(playerPositions) {
				p.Position = playerPositions[playerIdx]
				playerIdx++
			}
		} else {
			if enemyIdx < len(enemyPositions) {
				p.Position = enemyPositions[enemyIdx]
				enemyIdx++
			}
		}
	}
}

func GetFrontlineParticipants(battle *Battle, side Side) []*Participant {
	result := make([]*Participant, 0)
	for _, p := range battle.Participants {
		if p.Side != side || !p.IsAlive {
			continue
		}
		if GetRowForSide(p.Position, side) == RowFront {
			result = append(result, p)
		}
	}
	return result
}

func SelectFrontlineTarget(battle *Battle, side Side) *Participant {
	frontline := GetFrontlineParticipants(battle, side)
	if len(frontline) > 0 {
		return frontline[rand.Intn(len(frontline))]
	}
	return SelectRandomTarget(battle, side)
}

var beatenElements = map[int][]int{
	elementLight: {elementDark},
	elementDark:  {elementWind, elementEarth, elementWater, elementFire},
	elementWind:  {elementLight, elementEarth},
	elementEarth: {elementLight, elementWater},
	elementWater: {elementLight, elementFire},
	elementFire:  {elementLight, elementWind},
}

func getElementModifier(attackerElement, defenderElement int) float64 {
	if slices.Contains(beatenElements[attackerElement], defenderElement) {
		return strongElementMulti
	}
	if slices.Contains(beatenElements[defenderElement], attackerElement) {
		return weakElementMulti
	}
	return 1.0
}

func clampFloat(v, min, max float64) float64 {
	if v < min {
		return min
	}
	if v > max {
		return max
	}
	return v
}

func equipmentElementModifier(attacker, defender *Participant) float64 {
	modifier := 1.0
	if e := defender.Element; e > 0 && e < len(attacker.ElementAtk) {
		modifier += attacker.ElementAtk[e]
	}
	if e := attacker.Element; e > 0 && e < len(defender.ElementDef) {
		modifier *= 1 - clampFloat(defender.ElementDef[e], 0, MaxReduceHurtPercent)
	}
	return modifier
}
