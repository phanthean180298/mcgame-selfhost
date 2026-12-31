package combat

import "testing"

func stillBattle() (*TurnProcessor, *Participant, *Participant) {
	tp, momo, foe := skillBattle(strikeInfo(SkillRule{OwnLifeBlow: 30, SelfStun: 1, SelfStunState: 1}, nil))
	momo.lastTurn = tp.battle.CurrentRound
	return tp, momo, foe
}

func iconTold(actions []*BattleAction, who string) (id, rounds any) {
	for _, action := range actions {
		if added, ok := action.TargetState[stateBuffAdd].(map[string]interface{}); ok && action.TargetID == who {
			return added["id"], added[stateBuffRound]
		}
	}
	return nil, nil
}

func TestTheCasterStandsStillForOneTurnUnderAnIcon(t *testing.T) {
	tp, momo, _ := stillBattle()
	if id, rounds := iconTold(cast(tp, momo, "b"), momo.ID); id != 1 || rounds != 2 {
		t.Fatalf("icon %v for %v rounds, want 1 for this round and the next", id, rounds)
	}
	tp.statusManager.endTurn(momo.ID)

	tp.battle.CurrentRound++
	tp.startRoundBuffs()
	if len(momo.timedBuffs) != 1 {
		t.Fatal("the icon went before the lost turn")
	}
	if tp.beginTurn(momo).CanAct {
		t.Fatal("the caster acts in its next turn")
	}
	tp.statusManager.endTurn(momo.ID)

	tp.battle.CurrentRound++
	dropped := false
	for _, action := range tp.startRoundBuffs() {
		if icons, ok := action.TargetState[stateBuffDrop].([]int); ok && len(icons) == 1 && icons[0] == 1 {
			dropped = true
		}
	}
	if !dropped || !tp.beginTurn(momo).CanAct {
		t.Fatalf("icon dropped %v, the caster should act again", dropped)
	}
}

func TestTheResistingSkinEndsTheOwnStandstill(t *testing.T) {
	tp, momo, _ := stillBattle()
	cast(tp, momo, "b")
	tp.statusManager.endTurn(momo.ID)
	momo.RoundBuffs = []RoundBuff{{Cycle: 1, Rounds: 1, Effect: EffectCleanseSkin, Percent: 1, Chance: 100}}
	tp.battle.CurrentRound++
	tp.startRoundBuffs()
	if len(momo.timedBuffs) != 0 || !tp.beginTurn(momo).CanAct {
		t.Fatalf("states left %+v", momo.timedBuffs)
	}
}

func TestSelfRecoverWorksWhileStandingStill(t *testing.T) {
	tp, momo, _ := stillBattle()
	cast(tp, momo, "b")
	momo.RoundBuffs = []RoundBuff{{Cycle: 1, Rounds: 1, Effect: EffectSelfRecover, Percent: 10, Chance: 100}}
	momo.CurrentHP, momo.CurrentMP, momo.Critical = momo.MaxHP/10, momo.MaxMP, 0
	tp.battle.CurrentRound++
	tp.startRoundBuffs()
	if got, want := momo.CurrentHP, momo.MaxHP/5; got != want {
		t.Fatalf("HP %d, want %d", got, want)
	}
}
