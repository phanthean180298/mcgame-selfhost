package combat

import (
	"testing"

	"mcgame-server/internal/domain/skill"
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
	blow := skillStrike(hero, foe, 7038)
	tp.afterAttack(hero, blow)
	if blow[0].TargetState[stateBuffAdd] == nil {
		t.Fatalf("the blow shows %+v", blow[0].TargetState)
	}
	for turn := 1; turn <= 3; turn++ {
		tp.statusManager.ProcessTurnStart(foe.ID, foe)
		if blocked := !tp.statusManager.CanUseSkill(foe.ID); blocked != (turn <= 2) {
			t.Fatalf("turn %d: blocked = %v", turn, blocked)
		}
		tp.statusManager.endTurn(foe.ID)
	}
}

func TestTauntWithACompanionSkillIsADeedOfItsOwnOnWhoStillStands(t *testing.T) {
	buff := always(EffectStateAfterSkill, 0)
	buff.TriggerSkillID, buff.SkillID = 7046, 7056
	buff.State = &BuffRule{ID: 893, Icon: true, Rate: 150, Rounds: 2, Status: StatusTaunt}
	tp, hero, foe := effectBattle(t, buff)
	tp.skillGetter = oneSkill{&SkillInfo{Template: &skill.SkillTemplate{ID: 7056, Name: "Sức Mạnh Phán Quyết"}}}
	hero.applyRoundBuffs(1)

	deeds := tp.afterAttack(hero, skillStrike(hero, foe, 7046))
	if len(deeds) != 2 || deeds[0].SkillName != "Sức Mạnh Phán Quyết" || deeds[0].TargetState[stateBuffAdd] == nil || deeds[1].ActionType != ActionTypeTurnBack {
		t.Fatalf("deeds = %+v", deeds)
	}
	foe.IsAlive = false
	if deeds := tp.afterAttack(hero, skillStrike(hero, foe, 7046)); len(deeds) != 0 {
		t.Fatalf("the fallen are not taunted: %+v", deeds)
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

func TestOneOfSeveralStatesIsLeftBehind(t *testing.T) {
	tp, hero, foe := effectBattle(t, always(EffectReflect, 0))
	mixed := &BuffRule{OneOf: []*BuffRule{
		{ID: 1, Icon: true, Rate: 100, Rounds: 2, Status: StatusDizzy},
		{ID: 2, Icon: true, Rate: 100, Rounds: 2, Status: StatusSilence},
	}}
	seen := map[int]bool{}
	for range 200 {
		foe.timedBuffs = nil
		state := tp.rollBuff(hero, foe, mixed)
		if len(foe.timedBuffs) != 1 {
			t.Fatalf("%d states held", len(foe.timedBuffs))
		}
		seen[state[stateBuffAdd].(map[string]interface{})["id"].(int)] = true
	}
	if len(seen) != 2 {
		t.Fatalf("seen = %v", seen)
	}
}

func TestStateOfAnAttackProcIsShownAndKeepsItsPower(t *testing.T) {
	buff := always(EffectBreakDefence, 20)
	buff.Rounds, buff.Shown = 2, ShownBreakDefence
	tp, hero, foe := effectBattle(t, buff)
	hero.applyRoundBuffs(1)
	blow := strike(hero, foe, 10)
	tp.afterAttack(hero, blow)
	if blow[0].TargetState[stateBuffAdd] == nil {
		t.Fatalf("the blow shows %+v", blow[0].TargetState)
	}
	if power := tp.statusManager.powerOf(foe.ID, StatusBrokenDefence); power != 20 {
		t.Fatalf("power = %d, want 20", power)
	}
	tp.battle.CurrentRound += 5
	if gone := tp.dropTimedBuffs(foe); len(gone) != 1 {
		t.Fatalf("icon still shown: %+v", gone)
	}
}

func TestSkillIsCastOnceMoreByItsOdds(t *testing.T) {
	for odds, want := range map[float64]int{0: 1, 100: 2} {
		_, hero, foe := effectBattle(t)
		battle := NewBattle(BattleTypePVE, 1)
		battle.AddParticipant(hero)
		battle.AddParticipant(foe)
		hero.Hit, foe.MaxHP, foe.CurrentHP = 1000, 1_000_000, 1_000_000
		tp := NewTurnProcessor(battle, oneSkill{&SkillInfo{
			Template:     &skill.SkillTemplate{ID: 7046, SkillType: skill.SkillTypePhysical, AttackCount: 1, Multiplier: 1},
			CombatTarget: TargetEnemy, AreaSize: 1,
			Rule: &SkillRule{MinRate: 1, MaxRate: 1, RepeatOdds: odds},
		}})
		casts := 0
		for _, action := range tp.executeSkill(hero, &BattleCommand{ActorID: hero.ID, TargetID: foe.ID, SkillID: 7046}) {
			if action.ActionType == ActionTypeSkill && action.TargetID == foe.ID && (action.Damage > 0 || action.IsMiss) {
				casts++
			}
		}
		if casts != want {
			t.Errorf("odds %v: %d casts, want %d", odds, casts, want)
		}
	}
}
