package combat

import (
	"testing"

	"mcgame-server/internal/domain/stats"
)

func skillStrike(from, to *Participant, skillID int) []*BattleAction {
	actions := strike(from, to, 10)
	actions[0].ActionType, actions[0].SkillID = ActionTypeSkill, skillID
	return actions
}

func TestTauntFollowsOnlyTheNamedSkillAndLastsTwoTurns(t *testing.T) {
	buff := always(EffectStateAfterSkill, 0)
	buff.TriggerSkillID = 7038
	buff.State = &BuffRule{ID: 80135, Icon: true, Rate: 110, Rounds: 2, Status: StatusTaunt}
	tp, hero, foe := effectBattle(t, buff)
	hero.applyRoundBuffs(1)

	tp.afterAttack(hero, skillStrike(hero, foe, 9))
	if tp.statusManager.HasEffect(foe.ID, StatusTaunt) {
		t.Fatal("another skill must not taunt")
	}
	if shown := tp.afterAttack(hero, skillStrike(hero, foe, 7038)); len(shown) != 1 || shown[0].TargetID != foe.ID {
		t.Fatalf("shown = %+v", shown)
	}
	for turn := 1; turn <= 3; turn++ {
		tp.statusManager.ProcessTurnStart(foe.ID, foe)
		if blocked := !tp.statusManager.CanUseSkill(foe.ID); blocked != (turn <= 2) {
			t.Fatalf("turn %d: blocked = %v", turn, blocked)
		}
		tp.statusManager.endTurn(foe.ID)
	}
}

func TestDebuffResistanceCanStopTheTaunt(t *testing.T) {
	buff := always(EffectStateAfterSkill, 0)
	buff.TriggerSkillID = 7038
	buff.State = &BuffRule{ID: 80135, Rate: 110, Rounds: 2, Status: StatusTaunt}
	tp, hero, foe := effectBattle(t, buff)
	hero.applyRoundBuffs(1)
	foe.DebuffResist = 110
	tp.afterAttack(hero, skillStrike(hero, foe, 7038))
	if tp.statusManager.HasEffect(foe.ID, StatusTaunt) {
		t.Fatal("full resistance must stop it")
	}
}

func TestFreshStartRemovesEveryHarmfulStateAndResists(t *testing.T) {
	buff := always(EffectFreshStart, 0)
	buff.State = &BuffRule{ID: 3267, Rounds: 1, Good: true, Props: []BuffProp{{Prop: stats.PropResistDebuff, Size: 150, Flat: true}}}
	tp, hero, foe := effectBattle(t, buff)
	for _, status := range []StatusEffectType{StatusPoison, StatusSilence, StatusSleep} {
		tp.statusManager.AddEffect(hero.ID, NewStatusEffect(status, 3, 1, foe.ID))
	}
	tp.startRoundBuffs()
	if left := len(tp.statusManager.GetEffects(hero.ID)); left != 0 {
		t.Fatalf("%d states left", left)
	}
	if rate := debuffRate(1, foe, hero); rate != -0.5 {
		t.Fatalf("rate = %v, want -0.5", rate)
	}
	tp.battle.CurrentRound = 2
	hero.RoundBuffs = nil
	tp.startRoundBuffs()
	if rate := debuffRate(1, foe, hero); rate != 1 {
		t.Fatalf("rate = %v after one round, want 1", rate)
	}
}
