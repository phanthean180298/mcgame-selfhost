// Checks that a blow struck back can chain like any other blow, and that magic is answered as well as physical blows.
package combat

import (
	"testing"

	"mcgame-server/internal/domain/skill"
)

func blowsOf(actions []*BattleAction, actorID string, skillID int) int {
	count := 0
	for _, action := range actions {
		if action.ActorID == actorID && action.SkillID == skillID && (action.ActionType == ActionTypeAttack || action.ActionType == ActionTypeSkill) {
			count++
		}
	}
	return count
}

func TestCounterBlowChainsByTheChainChance(t *testing.T) {
	for combo, want := range map[int]int{0: 1, 100: 11} {
		tp, hero, foe := effectBattle(t)
		hero.MaxHP, hero.CurrentHP = 1<<30, 1<<30
		foe.EntityType, foe.Combo, foe.Hit = ParticipantTypePet, float64(combo), 100000
		actions := tp.buildCounterActions(foe, hero)
		if got := blowsOf(actions, foe.ID, counterSkillID); got != want {
			t.Errorf("chain %d: %d blows, want %d", combo, got, want)
		}
		if last := actions[len(actions)-1]; last.ActionType != ActionTypeTurnBack {
			t.Errorf("chain %d: the fighter does not walk back at the end", combo)
		}
	}
}

func TestMagicBlowIsAnsweredByCounterAndByStrikeBack(t *testing.T) {
	magic := &skill.SkillTemplate{ID: 7, SkillType: skill.SkillTypeMagic, Multiplier: 0.1}
	tp, hero, foe := effectBattle(t)
	tp.skillGetter = oneSkill{&SkillInfo{Template: &skill.SkillTemplate{SkillType: skill.SkillTypeMagic, Multiplier: 0.1}}}
	hero.MaxHP, hero.CurrentHP, hero.Hit = 1<<30, 1<<30, 100000
	foe.MaxHP, foe.CurrentHP, foe.Hit, foe.Counter, foe.Combo = 1<<30, 1<<30, 100000, 100, 100
	actions := tp.buildDamageActions(hero, foe, magic, ActionTypeSkill, 7, 0, false, false, true)
	if got := blowsOf(actions, foe.ID, counterSkillID); got != 11 {
		t.Errorf("counter blows after magic = %d, want 11", got)
	}
	buff := always(EffectStrikeBack, 1)
	buff.SkillID = 6365
	foe.RoundBuffs = []RoundBuff{buff}
	foe.applyRoundBuffs(1)
	if got := blowsOf(tp.strikeBack(hero, []*Participant{foe}), foe.ID, 6365); got != 2 {
		t.Errorf("strike back casts = %d, want 2", got)
	}
}

func TestOnlyTheFocusOfAnAreaSkillStrikesBack(t *testing.T) {
	tp, hero, foe := effectBattle(t)
	second := NewParticipant("3", "second", SideEnemy, true)
	tp.battle.AddParticipant(second)
	targets := []*Participant{foe, second}
	hero.MaxHP, hero.CurrentHP = 1<<40, 1<<40
	attack := []*BattleAction{}
	for _, p := range targets {
		p.Counter, p.Hit = 100, 100000
		attack = append(attack, &BattleAction{ActorID: hero.ID, TargetID: p.ID, ActionType: ActionTypeSkill, Damage: 5})
	}
	actions := tp.counterOfFocus(hero, second.ID, targets, attack)
	if blowsOf(actions, second.ID, counterSkillID) != 1 || blowsOf(actions, foe.ID, counterSkillID) != 0 {
		t.Fatalf("focus %d blows, other %d", blowsOf(actions, second.ID, counterSkillID), blowsOf(actions, foe.ID, counterSkillID))
	}
	attack[1].IsMiss = true
	if got := tp.counterOfFocus(hero, second.ID, targets, attack); got != nil {
		t.Fatalf("a missed focus strikes back: %d actions", len(got))
	}
}

func TestAreaSkillIsAnsweredThroughTheWholeCast(t *testing.T) {
	sk := &skill.SkillTemplate{ID: 7, SkillType: skill.SkillTypeMagic, Multiplier: 0.1}
	tp, hero, foe := effectBattle(t)
	tp.skillGetter = oneSkill{&SkillInfo{Template: sk, CombatTarget: TargetAllEnemy}}
	second := NewParticipant("3", "second", SideEnemy, true)
	tp.battle.AddParticipant(second)
	hero.MaxHP, hero.CurrentHP, hero.Hit = 1<<40, 1<<40, 100000
	for _, p := range []*Participant{foe, second} {
		p.MaxHP, p.CurrentHP, p.Counter, p.Hit = 1<<40, 1<<40, 100, 100000
	}
	actions := tp.executeSkill(hero, &BattleCommand{ActorID: hero.ID, TargetID: second.ID, ActionType: ClientActionSkill, SkillID: 7})
	if blowsOf(actions, second.ID, counterSkillID) != 1 || blowsOf(actions, foe.ID, counterSkillID) != 0 {
		t.Fatalf("focus %d blows, other %d", blowsOf(actions, second.ID, counterSkillID), blowsOf(actions, foe.ID, counterSkillID))
	}
}

func TestCounterOfAPlayerIsAsStrongAsAPlainAttack(t *testing.T) {
	for kind, want := range map[ParticipantType]float64{ParticipantTypeCharacter: 1, ParticipantTypePet: 1, ParticipantTypeCreature: CounterDamageMulti} {
		if got := counterSkill(&Participant{EntityType: kind}).Multiplier; got != want {
			t.Errorf("%v: %v, want %v", kind, got, want)
		}
	}
}
