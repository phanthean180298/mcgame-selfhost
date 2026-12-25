// The states of two divine pet passives. The taunt of Sức Mạnh Phán Quyết: 110, 130, 150% after Lôi
// Đình Thần Phạt, two turns of plain attacks, still weighed against the resistance of the target.
// Di Hình Hoán Vị takes its numbers from its companion skills 6754 to 6756: 20, 30, 40% each round
// to lose every harmful state and gain 80, 120, 150 points of debuff resistance for one round.
package combat

import (
	"mcgame-server/internal/domain/combat"
	"mcgame-server/internal/domain/stats"
)

const (
	judgementCode    = "SKILL702057"
	freshStartCode   = "SKILL701901"
	tauntFirstBuff   = 80135
	freshFirstBuff   = 3265
	tauntTurns       = 2
	freshStartRounds = 1
)

func tauntState(level int, rate float64) *combat.BuffRule {
	return &combat.BuffRule{ID: tauntFirstBuff + level - 1, Icon: true, Rate: rate, Rounds: tauntTurns, Status: combat.StatusTaunt}
}

func freshState(level int, resist float64) *combat.BuffRule {
	return &combat.BuffRule{
		ID: freshFirstBuff + level - 1, Good: true, Rounds: freshStartRounds,
		Props: []combat.BuffProp{{Prop: stats.PropResistDebuff, Size: resist, Flat: true}},
	}
}
