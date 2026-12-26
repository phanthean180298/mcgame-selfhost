// Rules of the pet workshop: stars, fusion, aptitude washing, growth washing, point reset and illusion.
// Random numbers come in from outside so the rules can be tested.
// Guesses: a pill adds its power in hundredths to the growth, and a fused pet lands anywhere in the next color.
package pet

import (
	"math"
	"math/rand/v2"
	"strconv"
	"time"
)

const (
	starRiskFrom     = 8
	divineClass      = 10
	freeDeleteGrowth = 1.3
	purpleGrowth     = 3
	orangeGrowth     = 4
	growthStep       = 100
	aptitudeLow      = 0.8
	aptitudeHigh     = 1.2
	sameClassBonus   = 20
	LuckStonePercent = 20
	illusionKey      = "illusion"
	illusionDraftKey = "illusionDraft"
)

var (
	starOdds       = [MaxPetStars + 1]int{100, 100, 100, 90, 80, 70, 60, 50, 30, 30, 30, 30, 20}
	starOddsBuffed = [MaxPetStars + 1]int{100, 100, 100, 100, 100, 100, 90, 75, 50, 50, 50, 50, 35}
	starGrowth     = map[int]float64{9: 0.1, 10: 0.3, 11: 0.35, 12: 0.4}
	fusionOdds     = [...]int{100, 80, 50, 30}
	seniorOdds     = map[int][]int{2: {50, 53, 58, 65, 74, 85, 100}, 3: {30, 33, 36, 40, 44, 49, 54, 60, 66, 73, 81, 90, 100}}
	illusionOdds   = map[int][2]float64{purpleGrowth: {15, 10}, orangeGrowth: {30, 15}}
	illusionShare  = map[int][2]float64{purpleGrowth: {0.10, 0.15}, orangeGrowth: {0.25, 0.30}}
	aptitudeNames  = [6]string{"", "aptStrength", "aptAgility", "aptStamina", "aptIntelligence", "aptEnergy"}
)

const FusionMaterials = 4

func AptitudeName(kind int) string {
	if kind < 1 || kind >= len(aptitudeNames) {
		return ""
	}
	return aptitudeNames[kind]
}

func (p *Pet) aptitude(kind int) *int {
	return [...]*int{nil, &p.AptStrength, &p.AptAgility, &p.AptStamina, &p.AptIntelligence, &p.AptEnergy}[kind]
}

func (p *Pet) Color() int { return ColorByGrowRate(p.GrowRate) }

func (p *Pet) IsDivine() bool {
	return int(creatureDataFloat(p.CreatureData, "classIds")) == divineClass
}

func (p *Pet) CanBeMaterial() bool {
	if state := p.ClientState(); p.IsFollowing || p.IsMounting || state == int(PetStateBattle) || state == int(PetStateFollowing) {
		return false
	}
	for slot := 1; slot <= TotalPetEquipmentSlots; slot++ {
		if wireInt(p.Property["equ"+strconv.Itoa(slot)]) > 0 {
			return false
		}
	}
	return !p.HasSouls()
}

func (p *Pet) HasSouls() bool {
	souls, _ := p.SoulInfo["data"].(map[string]interface{})
	for _, soul := range souls {
		if soul != nil && soul != false && soul != 0 {
			return true
		}
	}
	return false
}

func (p *Pet) DeleteNeedsPassword() bool {
	return p.GrowRate > freeDeleteGrowth
}

func (p *Pet) StarOdds(buffed bool) (int, bool) {
	next := p.UpgradeNum + 1
	if next > MaxPetStars {
		return 0, false
	}
	if buffed {
		return starOddsBuffed[next], true
	}
	return starOdds[next], true
}

func (p *Pet) StarResult(won, safe bool, power float64) {
	switch {
	case won:
		p.UpgradeNum++
		p.GrowRateAdd = roundGrowth(p.GrowRateAdd + power/growthStep)
	case p.UpgradeNum >= starRiskFrom && !safe:
		p.UpgradeNum, p.GrowRateAdd = 0, 0
	}
	p.UpdatedAt = time.Now()
}

func (p *Pet) ClearStars() {
	p.UpgradeNum, p.GrowRateAdd = 0, 0
	p.UpdatedAt = time.Now()
}

func (p *Pet) starGrowthBonus() float64 { return starGrowth[p.UpgradeNum] }

func FusionOdds(color, vipBonus int) (int, bool) {
	if color < 0 || color >= len(fusionOdds) {
		return 0, false
	}
	if color == purpleGrowth {
		return fusionOdds[color] + vipBonus, true
	}
	return fusionOdds[color], true
}

func SeniorOdds(color, materials int) (int, bool) {
	row := seniorOdds[color]
	if index := materials - FusionMaterials; index >= 0 && index < len(row) {
		return row[index], true
	}
	return 0, false
}

func SeniorPills(color, materials int) int {
	if color == purpleGrowth {
		return 2 * materials
	}
	return 1
}

func roundGrowth(value float64) float64 { return math.Round(value*growthStep) / growthStep }

func growthIn(color int, roll float64) float64 {
	low := 1.0
	if color > 0 {
		low = PetGrowRateBands[color-1]
	}
	steps := math.Round((PetGrowRateBands[color] - low) * growthStep)
	return roundGrowth(low + math.Ceil(max(roll, 1e-9)*steps)/growthStep)
}

func (p *Pet) FuseUp(roll float64) {
	p.GrowRate = growthIn(p.Color()+1, roll)
	p.UpdatedAt = time.Now()
}

func (p *Pet) CanWashGrowth() bool {
	return p.IsBound() && p.Color() >= 1 && p.GrowRate < PetGrowRateBands[p.Color()]
}

func (p *Pet) WashGrowth(roll float64) (before, after float64) {
	before, after = p.GrowRate, growthIn(p.Color(), roll)
	p.GrowRate = max(before, after)
	p.UpdatedAt = time.Now()
	return before, after
}

func (p *Pet) WashAptitude(kind int, senior bool, roll float64) (before, after int, ok bool) {
	base := creatureDataFloat(p.CreatureData, AptitudeName(kind))
	if base <= 0 || !p.IsBound() {
		return 0, 0, false
	}
	own := p.aptitude(kind)
	before = *own
	low, high := int(math.Round(base*aptitudeLow)), int(math.Round(base*aptitudeHigh))
	if before >= high {
		return before, before, false
	}
	if senior {
		low = before + 1
	}
	after = min(low+int(roll*float64(high-low+1)), high)
	*own = max(before, after)
	p.UpdatedAt = time.Now()
	return before, after, true
}

func (p *Pet) GivenPoints() int {
	return p.AptStrengthEx + p.AptAgilityEx + p.AptStaminaEx + p.AptIntelligenceEx + p.AptEnergyEx
}

func (p *Pet) ResetPoints() {
	p.AttrPoints += p.GivenPoints()
	p.AptStrengthEx, p.AptAgilityEx, p.AptStaminaEx, p.AptIntelligenceEx, p.AptEnergyEx = 0, 0, 0, 0, 0
	p.DistributedAttrPoints = 0
	p.UpdatedAt = time.Now()
}

func (p *Pet) illusionPart() float64 {
	odds := illusionOdds[p.Color()]
	if p.IsDivine() {
		return odds[0]
	}
	return odds[1]
}

func IllusionOdds(main, cost *Pet) (float64, bool) {
	if main.Color() < purpleGrowth || cost.Color() < purpleGrowth || !main.IsBound() {
		return 0, false
	}
	odds := main.illusionPart() + cost.illusionPart()
	if main.CreatureData["classId"] == cost.CreatureData["classId"] {
		return odds + sameClassBonus, true
	}
	return odds / 2, true
}

func (p *Pet) IllusionValue(kind int, roll float64) int {
	share := illusionShare[p.Color()]
	return int(math.Round(float64(*p.aptitude(kind)) * (share[0] + roll*(share[1]-share[0]))))
}

func (p *Pet) DraftIllusion(kind, value int) {
	p.SetProperty(illusionDraftKey, map[string]interface{}{"type": kind, "value": value})
	p.UpdatedAt = time.Now()
}

func (p *Pet) DropIllusionDraft() {
	p.EditProperty(func(property map[string]interface{}) { delete(property, illusionDraftKey) })
}

func (p *Pet) TakeIllusion() (string, int, bool) {
	draft, ok := p.Property[illusionDraftKey].(map[string]interface{})
	if !ok {
		return "", 0, false
	}
	name, value := AptitudeName(wireInt(draft["type"])), wireInt(draft["value"])
	if name == "" {
		return "", 0, false
	}
	old, _ := p.Property[illusionKey].(map[string]interface{})
	next := map[string]interface{}{name: value}
	for key, kept := range old {
		if key != name {
			next[key] = kept
		}
	}
	p.SetProperty(illusionKey, next)
	p.DropIllusionDraft()
	p.UpdatedAt = time.Now()
	return name + "Ex", value, true
}

func (p *Pet) Illusion(kind int) int {
	kept, _ := p.Property[illusionKey].(map[string]interface{})
	return wireInt(kept[AptitudeName(kind)])
}

func (p *Pet) ownAptitude(kind int) float64 {
	base := float64(*p.aptitude(kind))
	if base <= 0 {
		base = creatureDataFloat(p.CreatureData, AptitudeName(kind))
	}
	return base + float64(p.Illusion(kind))
}

func Roll() float64 { return rand.Float64() }
