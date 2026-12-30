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
	for combo, want := range map[int]int{0: 1, 100: 2} {
		tp, hero, foe := effectBattle(t)
		hero.MaxHP, hero.CurrentHP = 1<<30, 1<<30
		foe.Combo, foe.Hit = float64(combo), 100000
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
	buff := always(EffectStrikeBack, 1)
	buff.SkillID = 6365
	foe.RoundBuffs = []RoundBuff{buff}
	foe.applyRoundBuffs(1)

	actions := tp.buildDamageActions(hero, foe, magic, ActionTypeSkill, 7, 0, false, false, true)
	if got := blowsOf(actions, foe.ID, counterSkillID); got != 2 {
		t.Errorf("counter blows after magic = %d, want 2", got)
	}
	if got := blowsOf(tp.strikeBack(hero, []*Participant{foe}), foe.ID, 6365); got != 2 {
		t.Errorf("strike back casts = %d, want 2", got)
	}
}
