// Open-sourced by BaoLT

// NPC AI command selection for battle.
// In a fight that has a boss, every monster with a skill list uses a skill each turn, chosen evenly among
// those that are of use at that moment; without one it strikes the front line. This follows an old player
// guide (2010, docs/memory/boss-skills.md): three or four of the nine guards of the War God, who have three
// skills to open with, use the same sweep in the first round. A taunted or silenced monster strikes plainly,
// which the turn executor sees to. No source tells the limits below, they are our own.
package combat

import "math/rand"

const (
	npcHealBelow = 0.7
	npcRestBelow = 0.3
)

type NPCAISelector struct {
	skillGetter SkillGetter
}

type strongestHunter interface {
	HuntsStrongest(creatureTemplateID int) bool
}

type npcSkillChoice struct {
	skillID  int
	targetID string
}

func NewNPCAISelector(skillGetter SkillGetter) *NPCAISelector {
	return &NPCAISelector{skillGetter: skillGetter}
}

func (ai *NPCAISelector) SelectCommand(npc *Participant, battle *Battle) *BattleCommand {
	if battle.hasBoss() {
		if command := ai.trySkillCommand(npc, battle); command != nil {
			return command
		}
	}
	return ai.buildAttackCommand(npc, battle)
}

func (b *Battle) hasBoss() bool {
	for _, p := range b.Participants {
		if p.Side == SideEnemy && p.BossFlag > 0 {
			return true
		}
	}
	return false
}

func (ai *NPCAISelector) trySkillCommand(npc *Participant, battle *Battle) *BattleCommand {
	if ai.skillGetter == nil {
		return nil
	}
	choices := []npcSkillChoice{}
	for _, id := range ai.skillGetter.GetCreatureSkillIDs(int(npc.EntityID)) {
		info := ai.skillGetter.GetSkillInfo(id)
		if info == nil || info.Template == nil || npc.CurrentMP < info.Template.MPCost || !npc.canPay(info.Rule) {
			continue
		}
		if target := ai.skillTarget(npc, battle, info); target != nil {
			choices = append(choices, npcSkillChoice{id, target.ID})
		}
	}
	if len(choices) == 0 {
		return nil
	}
	choice := choices[rand.Intn(len(choices))]
	return &BattleCommand{ActorID: npc.ID, TargetID: choice.targetID, ActionType: ClientActionSkill, SkillID: choice.skillID}
}

func (ai *NPCAISelector) skillTarget(npc *Participant, battle *Battle, info *SkillInfo) *Participant {
	targets := NewTargetResolver(battle).GetValidTargets(npc, info.CombatTarget, true)
	foes := onSide(targets, getOppositeSide(npc.Side))
	if info.Close {
		foes = filterParticipants(foes, func(p *Participant) bool { return battle.CanStrike(npc, p) })
	}
	if !info.Support {
		return ai.pickFoe(npc, foes)
	}
	rule := info.Rule
	if rule == nil {
		rule = &SkillRule{}
	}
	friends := onSide(targets, npc.Side)
	switch {
	case info.WhenAllyFell && !hasFallen(battle, npc.Side):
		return nil
	case rule.Revive:
		if hasFallen(battle, npc.Side) {
			return npc
		}
		return nil
	case (rule.HealHP > 0 || rule.HealPower > 0 || rule.HealFromMP > 0 || rule.Flat > 0) && weakest(friends) != nil:
		return weakest(friends)
	case rule.HealMP > 0:
		return first(friends, func(p *Participant) bool { return float64(p.CurrentMP) < npcRestBelow*float64(p.MaxMP) })
	case info.Buff != nil && (info.Buff.Good || len(foes) == 0):
		if len(friends) == 0 {
			friends = []*Participant{npc}
		}
		return first(friends, func(p *Participant) bool { return !p.holds(info.Buff) })
	case info.Buff != nil:
		return ai.pickFoe(npc, foes)
	case rule.Cleanse > 0 && len(friends) > 0:
		return first(friends, func(p *Participant) bool { return p.holdsBad() })
	case rule.DrainMP > 0 || rule.DrainSP > 0:
		return ai.pickFoe(npc, foes)
	}
	return nil
}

func (ai *NPCAISelector) pickFoe(npc *Participant, foes []*Participant) *Participant {
	if len(foes) == 0 {
		return nil
	}
	hunter, ok := ai.skillGetter.(strongestHunter)
	if !ok || !hunter.HuntsStrongest(int(npc.EntityID)) {
		return foes[rand.Intn(len(foes))]
	}
	fastest, strongest := foes[0], foes[0]
	for _, foe := range foes[1:] {
		if foe.Speed > fastest.Speed {
			fastest = foe
		}
		if max(foe.Attack, foe.MagicAttack) > max(strongest.Attack, strongest.MagicAttack) {
			strongest = foe
		}
	}
	return []*Participant{fastest, strongest}[rand.Intn(2)]
}

func onSide(all []*Participant, side Side) []*Participant {
	return filterParticipants(all, func(p *Participant) bool { return p.Side == side })
}

func filterParticipants(all []*Participant, wanted func(*Participant) bool) []*Participant {
	kept := []*Participant{}
	for _, p := range all {
		if wanted(p) {
			kept = append(kept, p)
		}
	}
	return kept
}

func first(all []*Participant, wanted func(*Participant) bool) *Participant {
	if kept := filterParticipants(all, wanted); len(kept) > 0 {
		return kept[0]
	}
	return nil
}

func weakest(all []*Participant) *Participant {
	var found *Participant
	lowest := npcHealBelow
	for _, p := range all {
		if share := float64(p.CurrentHP) / float64(max(1, p.MaxHP)); share < lowest {
			found, lowest = p, share
		}
	}
	return found
}

func hasFallen(battle *Battle, side Side) bool {
	for _, p := range battle.Participants {
		if p.Side == side && !p.IsAlive {
			return true
		}
	}
	return false
}

func (p *Participant) holds(rule *BuffRule) bool {
	for _, timed := range p.timedBuffs {
		if timed.rule.ID == rule.ID {
			return true
		}
	}
	return false
}

func (p *Participant) holdsBad() bool {
	for _, timed := range p.timedBuffs {
		if !timed.rule.Good {
			return true
		}
	}
	return false
}

func (ai *NPCAISelector) buildAttackCommand(npc *Participant, battle *Battle) *BattleCommand {
	target := SelectFrontlineTarget(battle, SidePlayer)
	if target == nil {
		target = SelectRandomTarget(battle, SidePlayer)
	}
	if target == nil {
		return &BattleCommand{
			ActorID:    npc.ID,
			ActionType: ClientActionTimeout,
		}
	}

	return &BattleCommand{
		ActorID:    npc.ID,
		TargetID:   target.ID,
		ActionType: ClientActionAttack,
		SkillID:    0,
	}
}
