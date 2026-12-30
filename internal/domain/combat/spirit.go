// SP, the points that magic weapon skills cost. The official page of the original (July 2010) gives three rules: a fight
// starts with at most 80, a fight can raise it to 150 (the maximum in stats/profile.go), and who falls has 0.
// The client refuses a skill without the points and shows the cost. How much a round and a blow taken give is
// written nowhere: SpiritPerRound and SpiritPerBlow are our own numbers.
package combat

import (
	"maps"

	"mcgame-server/internal/domain/skill"
)

const (
	SpiritAtStart  = 80
	SpiritPerRound = 5
	SpiritPerBlow  = 5
)

func SpiritToCarry(points int) int {
	return min(max(points, 0), SpiritAtStart)
}

func (p *Participant) hasSpirit() bool {
	return p.EntityType == ParticipantTypeCharacter && p.MaxSP > 0
}

func (p *Participant) spiritCost(sk *skill.SkillTemplate) int {
	if sk.SPCost <= 0 || !p.hasSpirit() {
		return 0
	}
	return max(0, sk.SPCost-shareOf(sk.SPCost, p.effectPercent(EffectCheapSpirit)))
}

func (p *Participant) spiritFromBlow(damage int) map[string]interface{} {
	if damage <= 0 || !p.IsAlive || !p.hasSpirit() || p.CurrentSP >= p.MaxSP {
		return nil
	}
	return p.refill(0, SpiritPerBlow)
}

func (tp *TurnProcessor) spiritOfRound(p *Participant) int {
	if tp.battle.CurrentRound <= 1 || !p.hasSpirit() || p.CurrentSP >= p.MaxSP {
		return 0
	}
	gained := float64(SpiritPerRound)
	for _, buff := range p.activeEffects {
		if buff.Effect == EffectRegenSP {
			gained += buff.Percent
		}
	}
	return int(gained)
}

func (tp *TurnProcessor) castSkill(actor *Participant, cmd *BattleCommand) []*BattleAction {
	actor.spiritSpent, actor.lifePaid = false, false
	actions := tp.executeSkill(actor, cmd)
	told := map[string]interface{}{}
	if actor.spiritSpent {
		told[stateUseSP] = actor.CurrentSP
	}
	if actor.lifePaid {
		told[stateUseHP] = actor.lifeAfterPay
	}
	if len(told) == 0 {
		return actions
	}
	for _, action := range actions {
		if action.ActorID == actor.ID {
			maps.Copy(told, action.SourceState)
			action.SourceState = told
			break
		}
	}
	return actions
}
