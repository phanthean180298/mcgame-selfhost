// Open-sourced by BaoLT

// Bonuses of skills, features and food on the final pet sheet. A stat is (all plain numbers) x (1 + the sum of all percents), the
// percents of the gear among them: reference folder of Phan (Hệ_Số_Stat), approved on 30 December 2026. They multiplied before.
package pet

import (
	"fmt"
	"math"
	"strconv"
)

const (
	DefaultPetSkillSlots = 5
	TotalPetSkillSlots   = 15

	rateDecimals = 100
)

var scalableByGear = []int{1, 2, 4, 5, 6, 7, 11}

type SkillStatBonuses struct {
	Scaled map[int]float64
	Direct map[int]float64
	Named  map[string]float64
	Shift  float64

	Growth         map[int]float64
	SpellPerSpirit float64
}

func NewSkillStatBonuses() SkillStatBonuses {
	return SkillStatBonuses{
		Scaled: make(map[int]float64),
		Direct: make(map[int]float64),
	}
}

func (b *SkillStatBonuses) AddScaled(propID int, value float64) {
	if b == nil || propID <= 0 || value == 0 {
		return
	}
	if b.Scaled == nil {
		b.Scaled = make(map[int]float64)
	}
	b.Scaled[propID] += value
}

func (b *SkillStatBonuses) AddDirect(propID int, value float64) {
	if b == nil || propID <= 0 || value == 0 {
		return
	}
	if b.Direct == nil {
		b.Direct = make(map[int]float64)
	}
	b.Direct[propID] += value
}

func (b *SkillStatBonuses) AddNamed(property string, value float64) {
	if b == nil || property == "" || value == 0 {
		return
	}
	if b.Named == nil {
		b.Named = make(map[string]float64)
	}
	b.Named[property] += value
}

func (b SkillStatBonuses) IsZero() bool {
	return len(b.Scaled) == 0 && len(b.Direct) == 0 && len(b.Named) == 0 && len(b.Growth) == 0 && b.SpellPerSpirit == 0
}

func (p *Pet) SetSkillBonuses(bonuses SkillStatBonuses) {
	p.skillBonuses = bonuses
}

func (p *Pet) SkillBonuses() SkillStatBonuses {
	if p == nil {
		return NewSkillStatBonuses()
	}
	return p.skillBonuses
}

func (p *Pet) applySkillBonuses() {
	if p == nil || (p.skillBonuses.IsZero() && len(p.equipmentBonuses.Percent) == 0) {
		return
	}
	if p.Property == nil {
		p.Property = make(map[string]interface{})
	}

	bonuses := p.skillBonuses.sizedFor(p.QualityFactor(), petStatNumberValue(p.Property[spiritStatKey]))
	percent := p.percentsWith(bonuses.Scaled)
	p.MaxHP = applySkillScaledBonus(p.MaxHP, bonuses.Direct[1], percent[1])
	p.MaxMP = applySkillScaledBonus(p.MaxMP, bonuses.Direct[2], percent[2])

	p.Property["finalHp"] = p.MaxHP
	p.Property["finalMp"] = p.MaxMP
	p.Property["finalAttack"] = applySkillScaledBonus(petCombatStatIntValue(p.Property, "finalAttack"), bonuses.Direct[4], percent[4])
	p.Property["finalMAttack"] = applySkillScaledBonus(petCombatStatIntValue(p.Property, "finalMAttack"), bonuses.Direct[5], percent[5])
	p.Property["finalDefence"] = applySkillScaledBonus(petCombatStatIntValue(p.Property, "finalDefence"), bonuses.Direct[6], percent[6])
	p.Property["finalMDefence"] = applySkillScaledBonus(petCombatStatIntValue(p.Property, "finalMDefence"), bonuses.Direct[7], percent[7])
	p.Property["finalHit"] = applySkillScaledBonus(petCombatStatIntValue(p.Property, "finalHit"), bonuses.Direct[8], percent[8])
	p.Property["finalDodge"] = applySkillScaledBonus(petCombatStatIntValue(p.Property, "finalDodge"), bonuses.Direct[9], percent[9])
	p.Property["finalSpeed"] = applySkillScaledBonus(petCombatStatIntValue(p.Property, "finalSpeed"), bonuses.Direct[11], percent[11])
	p.Property["finalCounter"] = shownRateValue(petStatNumberValue(p.Property["finalCounter"]) + bonuses.Direct[10])
	p.Property["finalCombo"] = shownRateValue(petStatNumberValue(p.Property["finalCombo"]) + bonuses.Direct[12])
	p.Property["finalCritical"] = shownRateValue(petStatNumberValue(p.Property["finalCritical"]) + bonuses.Direct[13])
	p.Property["finalDefy"] = shownRateValue(petStatNumberValue(p.Property["finalDefy"]) + bonuses.Direct[14])
	p.Property["finalReduceHurt1"] = roundedIntValue(petStatNumberValue(p.Property["finalReduceHurt1"]) + bonuses.Direct[15])
	p.Property["finalReduceHurt2"] = roundedIntValue(petStatNumberValue(p.Property["finalReduceHurt2"]) + bonuses.Direct[16])
	p.Property["finalResiDizzy"] = roundedIntValue(petStatNumberValue(p.Property["finalResiDizzy"]) + bonuses.Direct[17])
	p.Property["finalResiConfusion"] = roundedIntValue(petStatNumberValue(p.Property["finalResiConfusion"]) + bonuses.Direct[18])
	p.Property["finalResiSleep"] = roundedIntValue(petStatNumberValue(p.Property["finalResiSleep"]) + bonuses.Direct[19])
	p.Property["finalRebornRate"] = shownRateValue(petStatNumberValue(p.Property["finalRebornRate"]) + bonuses.Direct[34])

	for property, value := range bonuses.Named {
		p.Property[property] = petStatNumberValue(p.Property[property]) + value
	}

	if expBonus := bonuses.Direct[25]; expBonus != 0 {
		p.Property["petBattleExpPct"] = roundedIntValue(expBonus)
	} else {
		delete(p.Property, "petBattleExpPct")
	}
}

func (p *Pet) percentsWith(scaled map[int]float64) map[int]float64 {
	total := make(map[int]float64, len(scaled)+len(scalableByGear))
	for propID, value := range scaled {
		total[propID] = value
	}
	for _, propID := range scalableByGear {
		total[propID] += float64(p.equipmentBonuses.Percent[propID])
	}
	return total
}

func (p *Pet) OutsidePercents() map[int]float64 {
	if p == nil {
		return nil
	}
	return p.percentsWith(p.skillBonuses.sizedFor(p.QualityFactor(), petStatNumberValue(p.Property[spiritStatKey])).Scaled)
}

func (p *Pet) BattleExpPercent() int {
	return petCombatStatIntValue(p.Property, "petBattleExpPct")
}

func (p *Pet) SkillSlotValue(slot int) int {
	if slot < 1 || slot > TotalPetSkillSlots {
		return 0
	}
	if p == nil || p.Property == nil {
		return defaultPetSkillSlotValue(slot)
	}

	value, ok := parsePetSkillSlotValue(p.Property[petSkillSlotKey(slot)])
	if !ok {
		return defaultPetSkillSlotValue(slot)
	}
	if slot <= DefaultPetSkillSlots && value < 0 {
		return 0
	}
	if slot > DefaultPetSkillSlots && value < 0 {
		return -1
	}

	return value
}

func (p *Pet) LearnedSkillSlots() []PetSkill {
	skills := make([]PetSkill, 0, TotalPetSkillSlots)
	for slot := 1; slot <= TotalPetSkillSlots; slot++ {
		skillID := p.SkillSlotValue(slot)
		if skillID <= 0 {
			continue
		}
		skills = append(skills, PetSkill{
			ID:    skillID,
			Level: 1,
			Slot:  slot,
		})
	}

	return skills
}

func petSkillSlotKey(slot int) string {
	return fmt.Sprintf("skill%d", slot)
}

func defaultPetSkillSlotValue(slot int) int {
	if slot <= DefaultPetSkillSlots {
		return 0
	}
	return -1
}

func parsePetSkillSlotValue(value interface{}) (int, bool) {
	switch typed := value.(type) {
	case int:
		return typed, true
	case int32:
		return int(typed), true
	case int64:
		return int(typed), true
	case float64:
		return int(typed), true
	case float32:
		return int(typed), true
	case string:
		if typed == "" {
			return 0, false
		}
		parsed, err := strconv.Atoi(typed)
		if err != nil {
			return 0, false
		}
		return parsed, true
	default:
		return 0, false
	}
}

func applySkillScaledBonus(base int, direct, scaled float64) int {
	value := float64(base) + direct
	value += value * scaled / 100
	return roundedIntValue(value)
}

func roundedIntValue(value float64) int {
	return int(math.Round(value))
}

func shownRateValue(value float64) interface{} {
	shown := math.Round(value*rateDecimals) / rateDecimals
	if shown == math.Trunc(shown) {
		return int(shown)
	}
	return shown
}

func petStatNumberValue(value interface{}) float64 {
	switch typed := value.(type) {
	case int:
		return float64(typed)
	case int32:
		return float64(typed)
	case int64:
		return float64(typed)
	case float32:
		return float64(typed)
	case float64:
		return typed
	case string:
		parsed, err := strconv.ParseFloat(typed, 64)
		if err != nil {
			return 0
		}
		return parsed
	default:
		return 0
	}
}

func petCombatStatIntValue(props map[string]interface{}, key string) int {
	if props == nil {
		return 0
	}
	return roundedIntValue(petStatNumberValue(props[key]))
}
