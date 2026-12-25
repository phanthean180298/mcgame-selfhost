// Passives whose size depends on the pet itself.
//
// "Kích Thích Tiềm Năng" (SKILL486701, 486801, 486901, 487001) writes its numbers as "x hệ số phẩm chất".
// The client explains that factor as the basic growth plus the growth from strengthening, which also
// multiplies the aptitudes. Levels 2 and 3 of the kind "Ngưng Tụ" leave the factor out behind HP only;
// it is applied there too, otherwise a higher level would give less HP than level 1.
//
// "Cân Bằng Chi Thược" (SKILL487701) raises magic attack by 0.05 / 0.1 / 0.15 percent for each point of
// "tinh thần". That is read as the stat "Thần" (energy), inferred from the name only.
package pet

const (
	propHP           = 1
	propMP           = 2
	propAttack       = 4
	propMagicAttack  = 5
	propDefence      = 6
	propMagicDefence = 7
	propHit          = 8
	propDodge        = 9
	propCounter      = 10
	propCombo        = 12
	propCutPhysical  = 15
	propCutMagic     = 16
	spiritKeyCode    = "SKILL487701"
	balancedCode     = "SKILL486701"
	condensedCode    = "SKILL486801"
	stormCode        = "SKILL486901"
	hotBloodedCode   = "SKILL487001"
	spiritStatKey    = "finalEnergy"
)

var (
	spellPerSpirit = [passiveMaxLevel]float64{0.05, 0.1, 0.15}

	growthPassives = map[string]map[int][passiveMaxLevel]float64{
		balancedCode: {
			propHP: {450, 640, 830}, propMP: {300, 430, 560},
			propDefence: {180, 290, 400}, propMagicDefence: {180, 290, 400},
		},
		condensedCode: {
			propHP: {150, 220, 290}, propCounter: {1, 1.6, 2.2},
			propCutPhysical: {0.55, 0.9, 1.25}, propCutMagic: {0.55, 0.9, 1.25},
		},
		stormCode: {
			propSpeedBonus: {50, 70, 90}, propHit: {1, 1.6, 2.2},
			propDodge: {1, 1.6, 2.2}, propCombo: {0.55, 0.9, 1.25},
		},
		hotBloodedCode: {
			propMP: {270, 390, 510}, propAttack: {160, 220, 290},
			propMagicAttack: {160, 220, 290}, propCritBonus: {0.55, 0.9, 1.25},
		},
	}
)

func (b *SkillStatBonuses) AddGrowth(propID int, value float64) {
	if b == nil || propID <= 0 || value == 0 {
		return
	}
	if b.Growth == nil {
		b.Growth = make(map[int]float64)
	}
	b.Growth[propID] += value
}

func (b *SkillStatBonuses) addGrowthPassive(codeName string, level int) {
	if codeName == spiritKeyCode {
		b.SpellPerSpirit += spellPerSpirit[level-1]
		return
	}
	for propID, sizes := range growthPassives[codeName] {
		b.AddGrowth(propID, sizes[level-1])
	}
}

func (b SkillStatBonuses) sizedFor(growth, spirit float64) SkillStatBonuses {
	if len(b.Growth) == 0 && b.SpellPerSpirit == 0 {
		return b
	}
	sized := NewSkillStatBonuses()
	sized.Named, sized.Shift = b.Named, b.Shift
	for propID, value := range b.Direct {
		sized.AddDirect(propID, value)
	}
	for propID, value := range b.Scaled {
		sized.AddScaled(propID, value)
	}
	for propID, value := range b.Growth {
		sized.AddDirect(propID, value*growth)
	}
	sized.AddScaled(propMagicAttack, b.SpellPerSpirit*spirit)
	return sized
}

func (p *Pet) QualityFactor() float64 {
	return p.GrowRate + p.GrowRateAdd + p.starGrowthBonus()
}
