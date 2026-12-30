// The gap of levels in fights with monsters: against a monster more than levelGapFree levels above, a character or pet deals half
// and takes double. Approved by Phan on 30 December 2026. Sources, guides by players and no official formula: half and double
// from about ten levels (https://zhidao.baidu.com/question/918352521647217219.html), the same with a limit of fifteen in
// December 2010 (http://www.lequ.com/mlxt/201012/9994.html). Each fighter counts with its own level, a pet with that of the pet:
// our reading. No source was found for a monster of a lower level or for players against each other, so nothing changes there.
// Healing is not touched. Damage by a share of health (lifeDamage) and poison pass the cut, as the reference folder of Phan says.
// A monster with an AttackScale does not double: its hits were measured by a character of level 53, far below it.
package combat

const (
	levelGapFree   = 10
	gapWeakShare   = 0.5
	gapStrongShare = 2.0
)

func levelGapFactor(attacker, defender *Participant) float64 {
	isFromMonster := attacker.EntityType == ParticipantTypeCreature
	if isFromMonster == (defender.EntityType == ParticipantTypeCreature) {
		return 1
	}
	switch {
	case !isFromMonster && defender.Level > attacker.Level+levelGapFree:
		return gapWeakShare
	case isFromMonster && attacker.AttackScale <= 0 && attacker.Level > defender.Level+levelGapFree:
		return gapStrongShare
	}
	return 1
}

func beforeGapCut(damage int, attacker, defender *Participant) int {
	return int(float64(damage) / min(levelGapFactor(attacker, defender), 1))
}
