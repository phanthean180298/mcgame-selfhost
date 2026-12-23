// Open-sourced by BaoLT

// Growth of magic weapon stats as the client tooltip shows it: the main weapon
// multiplies HP and speed by its level, the sub weapons add a percentage by
// their stars, one star for each refined line at its maximum.
package magicweapon

var mwHPGrowMap = []float64{
	1, 1.4, 2.9, 4.8, 7.3, 11.2, 15.2, 19.7, 27.4, 34.1,
	40.7, 47.4, 55, 62.6, 70.2, 77.8, 85.4, 93, 100.6, 108.2, 115.8,
}

var mwSpeedGrowMap = []float64{
	1, 1.5, 2, 3.6, 6.2, 8.9, 11.8, 13.3, 16.2, 19.3,
	22.6, 25.8, 29.3, 32, 34.7, 38, 41.3, 44.6, 47.9, 51.2, 54.5,
}

const (
	PropTypeHP           = 1
	PropTypeMP           = 2
	PropTypeAttack       = 4
	PropTypeMagicAttack  = 5
	PropTypeDefence      = 6
	PropTypeMagicDefence = 7
	PropTypeHit          = 8
	PropTypeDodge        = 9
	PropTypeSpeed        = 11
	PropTypeCritical     = 13
	PropTypeResiCritical = 27
)

func MainGrowMultiplier(propType, upgradeNum int) float64 {
	if upgradeNum < 0 {
		upgradeNum = 0
	}
	switch propType {
	case PropTypeHP:
		if upgradeNum >= len(mwHPGrowMap) {
			upgradeNum = len(mwHPGrowMap) - 1
		}
		return mwHPGrowMap[upgradeNum]
	case PropTypeSpeed:
		if upgradeNum >= len(mwSpeedGrowMap) {
			upgradeNum = len(mwSpeedGrowMap) - 1
		}
		return mwSpeedGrowMap[upgradeNum]
	}
	return 1
}

var subMWGrowPercent = []float64{0, 4, 12, 24}

func SubGrowPercent(upgradeNum int) float64 {
	if upgradeNum < 0 {
		upgradeNum = 0
	}
	if upgradeNum >= len(subMWGrowPercent) {
		upgradeNum = len(subMWGrowPercent) - 1
	}
	return subMWGrowPercent[upgradeNum]
}
