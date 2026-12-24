// Open-sourced by BaoLT

package combat

import "testing"

func effectBattle(t *testing.T, buffs ...RoundBuff) (*TurnProcessor, *Participant, *Participant) {
	t.Helper()
	hero := NewParticipant("1", "hero", SidePlayer, false)
	hero.MaxHP, hero.CurrentHP, hero.Attack, hero.MagicAttack = 1000, 400, 200, 50
	foe := NewParticipant("2", "foe", SideEnemy, true)
	foe.MaxHP, foe.CurrentHP, foe.MaxMP, foe.CurrentMP, foe.Defense, foe.MagicDefense = 5000, 5000, 100, 100, 100, 80
	hero.RoundBuffs = buffs
	battle := NewBattle(BattleTypePVE, 1)
	battle.AddParticipant(hero)
	battle.AddParticipant(foe)
	battle.CurrentRound = 1
	return NewTurnProcessor(battle, nil), hero, foe
}

func always(effect RoundEffect, percent float64) RoundBuff {
	return RoundBuff{Cycle: 5, Rounds: 2, Effect: effect, Percent: percent, Chance: 100}
}

func strike(from, to *Participant, damage int) []*BattleAction {
	return []*BattleAction{{ActorID: from.ID, TargetID: to.ID, ActionType: ActionTypeAttack, Damage: damage}}
}

func TestHealFromAttackAtRoundStart(t *testing.T) {
	tp, hero, _ := effectBattle(t, always(EffectHealFromAttack, 10))
	actions := tp.startRoundBuffs()
	if hero.CurrentHP != 420 || len(actions) != 1 || actions[0].Damage != -20 {
		t.Fatalf("hp = %d, actions = %+v", hero.CurrentHP, actions)
	}
}

func TestLostHPRaisesAttackByFullSteps(t *testing.T) {
	tp, hero, _ := effectBattle(t, always(EffectLostHPAttack, 5))
	tp.startRoundBuffs()
	if got := tp.attackerView(hero).Attack; got != 230 {
		t.Fatalf("attack at 60%% lost = %d, want 230", got)
	}
	if hero.Attack != 200 {
		t.Fatal("the fighter itself must not change")
	}
}

func TestAttackProcsLandOnTheTarget(t *testing.T) {
	tp, hero, foe := effectBattle(t, always(EffectBreakDefence, 20), always(EffectPoison, 10),
		always(EffectBurnMana, 5), always(EffectSilence, 100))
	tp.startRoundBuffs()
	tp.afterAttack(hero, strike(hero, foe, 500))
	view := tp.defenderView(foe)
	if view.Defense != 80 || view.MagicDefense != 80 {
		t.Fatalf("defence = %d/%d, want 80/80", view.Defense, view.MagicDefense)
	}
	turn := tp.statusManager.ProcessTurnStart(foe.ID, foe)
	if turn.DamageTaken != 50 || turn.ManaBurned != 5 {
		t.Fatalf("poison = %d, mana = %d, want 50 and 5", turn.DamageTaken, turn.ManaBurned)
	}
	actions := tp.statusActions(foe, turn)
	if foe.CurrentHP != 4950 || foe.CurrentMP != 95 || len(actions) != 2 {
		t.Fatalf("hp = %d, mp = %d, actions = %d", foe.CurrentHP, foe.CurrentMP, len(actions))
	}
}

func TestLifeStealAndReflectShareTheDamage(t *testing.T) {
	tp, hero, foe := effectBattle(t, always(EffectLifeSteal, 10))
	foe.RoundBuffs = []RoundBuff{always(EffectReflect, 5)}
	tp.startRoundBuffs()
	tp.afterAttack(hero, strike(hero, foe, 1000))
	if hero.CurrentHP != 450 {
		t.Fatalf("hp = %d, want 400+100-50", hero.CurrentHP)
	}
}

func TestReflectCanDefeatTheAttacker(t *testing.T) {
	tp, hero, foe := effectBattle(t)
	hero.CurrentHP = 10
	foe.RoundBuffs = []RoundBuff{always(EffectReflect, 5)}
	tp.startRoundBuffs()
	actions := tp.afterAttack(hero, strike(hero, foe, 1000))
	if hero.IsAlive || actions[len(actions)-1].ActionType != ActionTypeDie {
		t.Fatalf("alive = %v, actions = %d", hero.IsAlive, len(actions))
	}
}

func TestCutDamageAndDebuffRates(t *testing.T) {
	tp, hero, foe := effectBattle(t, always(EffectCutDamage, 8), always(EffectDebuffHit, 12))
	foe.DebuffResist = 2
	tp.startRoundBuffs()
	if got := cutDamage(hero, 1000); got != 920 {
		t.Fatalf("damage = %d, want 920", got)
	}
	if got := debuffRate(0.5, hero, foe); got < 0.599 || got > 0.601 {
		t.Fatalf("debuff rate = %v, want 0.6", got)
	}
}

func TestRoundBuffChangesTheAttackUsedInBattle(t *testing.T) {
	tp, hero, _ := effectBattle(t, RoundBuff{Cycle: 5, Rounds: 1, Prop: 4, Percent: 10})
	hero.EffStats.Set(4, 200)
	tp.startRoundBuffs()
	if hero.Attack != 220 {
		t.Fatalf("attack = %d, want 220", hero.Attack)
	}
	tp.battle.CurrentRound = 2
	tp.startRoundBuffs()
	if hero.Attack != 200 {
		t.Fatalf("attack after the buff = %d, want 200", hero.Attack)
	}
}
