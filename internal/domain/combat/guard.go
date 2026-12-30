// Two ways to suffer for somebody else. A guard steps in front of one ally: physical blows aimed at that ally alone hit
// the guard, until the guard's own next turn. Master and pet can share pain: a part of each blow goes to the other one,
// who never loses the last point of HP by it (our own choice, the original says nothing about that).
package combat

func (p *Participant) wards(allyID string) bool {
	for _, timed := range p.timedBuffs {
		if timed.ward != "" && timed.ward == allyID {
			return true
		}
	}
	return false
}

func (p *Participant) endGuard() {
	p.loseBuff(func(b timedBuff) bool { return b.ward != "" })
}

func (tp *TurnProcessor) guardOf(target *Participant) *Participant {
	for _, ally := range tp.battle.Participants {
		if ally == nil || !ally.IsAlive || ally.Side != target.Side || ally.ID == target.ID {
			continue
		}
		if ally.wards(target.ID) && (ally.isBound() || tp.statusManager.CanAct(ally.ID)) {
			return ally
		}
	}
	return target
}

func (tp *TurnProcessor) companionOf(p *Participant) *Participant {
	for _, other := range tp.battle.Participants {
		if other == nil || !other.IsAlive || other.Side != p.Side {
			continue
		}
		pet, master := other, p
		if p.EntityType == ParticipantTypePet {
			pet, master = p, other
		}
		if pet.EntityType == ParticipantTypePet && master.EntityType == ParticipantTypeCharacter && pet.OwnerID == master.EntityID {
			return other
		}
	}
	return nil
}

func (tp *TurnProcessor) wardFor(actor *Participant, targets []*Participant) *Participant {
	if actor.EntityType == ParticipantTypePet {
		return tp.companionOf(actor)
	}
	for _, target := range targets {
		if target.ID != actor.ID && target.Side == actor.Side && target.IsAlive {
			return target
		}
	}
	for _, ally := range tp.battle.GetAliveParticipants(actor.Side) {
		if ally.ID != actor.ID {
			return ally
		}
	}
	return nil
}

func (tp *TurnProcessor) standGuard(actor *Participant, targets []*Participant, info *SkillInfo) []*BattleAction {
	action := tp.supportAction(actor, actor, info.Template)
	if ally := tp.wardFor(actor, targets); ally != nil {
		addState(action, tp.holdBuff(actor, actor, info.Buff))
		actor.timedBuffs[len(actor.timedBuffs)-1].ward = ally.ID
		action.TargetID, action.TargetPosition, action.TargetNewHP = ally.ID, ally.Position, ally.CurrentHP
	}
	actions := []*BattleAction{action}
	if shouldTurnBackAfterStationarySkill(info.Template, false) {
		actions = append(actions, buildTurnBackAction(tp.battle.CurrentRound, actor))
	}
	return actions
}

func (tp *TurnProcessor) sharePain(target *Participant, damage int) int {
	part := shareOf(damage, min(fullChance, target.effectPercent(EffectSharePain)))
	if part <= 0 {
		return damage
	}
	other := tp.companionOf(target)
	if other == nil || other.isBound() {
		return damage
	}
	part = min(part, other.CurrentHP-leastLifeLeft)
	if part <= 0 {
		return damage
	}
	other.CurrentHP -= part
	target.painShared = map[string]interface{}{"sid": other.Position, "hp": other.CurrentHP}
	return damage - part
}
