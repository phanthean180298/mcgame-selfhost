// Open-sourced by BaoLT

// Client feature property numbers for pets. Souls, talents and stones all use the
// same numbering: basic stats go to the direct bonus table, the rest are written to
// the named pet property. Numbers without a known property add nothing.
package pet

var directFeatureProps = map[int]bool{
	1: true, 2: true, 4: true, 5: true, 6: true, 7: true, 8: true, 9: true,
	10: true, 11: true, 13: true, 34: true,
}

var namedFeatureProps = map[int]string{
	14: "finalDefy", 31: "finalResiCritical", 32: "finalDebuffSuccRate",
	41: "finalPraDef", 42: "finalPraMagDef",
	43: "finalResiDizzy", 44: "finalResiConfusion", 45: "finalResiSleep",
	46: "finalResiPoison", 49: "finalResiLight", 50: "finalResiRage",
	52: "finalConfusion", 53: "finalDizzy", 54: "finalPoison", 55: "finalRage",
	56: "finalSleep", 58: "finalResiDebuff",
	59: "finalPraDef", 60: "finalPraMagDef", 61: "finalResiDefy",
	62: "finalEnhPhyHurt", 63: "finalEnhMagicHurt", 70: "finalResiDebuff",
	71: "finalCriticalDamage", 72: "finalBreakReborn",
}

var passiveSkillDirectProps = map[int]bool{12: true, 15: true, 16: true, 17: true, 18: true, 19: true, 25: true}

func (b *SkillStatBonuses) AddPassiveSkillProp(propID int, value float64) {
	if passiveSkillDirectProps[propID] {
		b.AddDirect(propID, value)
		return
	}
	b.AddFeatureProp(propID, value)
}

func (b *SkillStatBonuses) AddFeatureProp(propID int, value float64) {
	if directFeatureProps[propID] {
		b.AddDirect(propID, value)
		return
	}
	b.AddNamed(namedFeatureProps[propID], value)
}
