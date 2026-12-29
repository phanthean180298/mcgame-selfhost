// Fleeing must work whatever the speed or the states of the one who flees, and must end with the fading step.
package combat

import "testing"

func fleeBattle(t *testing.T) (*Battle, *TurnProcessor) {
	t.Helper()
	battle := NewBattle(BattleTypePVE, 20)
	hero := NewParticipant("1", "player", SidePlayer, false)
	hero.EntityType, hero.Position = ParticipantTypeCharacter, 10
	hero.CurrentHP, hero.MaxHP, hero.IsAlive, hero.Speed = 1, 100, true, 1
	enemy := NewParticipant("2", "enemy", SideEnemy, true)
	enemy.EntityType, enemy.Position = ParticipantTypeCreature, 0
	enemy.CurrentHP, enemy.MaxHP, enemy.IsAlive, enemy.Speed = 100, 100, true, 9999
	enemy.Attack = 9999
	battle.AddParticipant(hero)
	battle.AddParticipant(enemy)
	tp := NewTurnProcessor(battle, nil)
	tp.SetCommand(&BattleCommand{ActorID: "1", ActionType: ClientActionEscape})
	tp.SetCommand(&BattleCommand{ActorID: "2", TargetID: "1", ActionType: ClientActionAttack})
	return battle, tp
}

func assertFled(t *testing.T, battle *Battle, result *RoundResult) {
	t.Helper()
	if !result.PlayerFled || !result.BattleEnded {
		t.Fatalf("fled = %v, ended = %v, want both true", result.PlayerFled, result.BattleEnded)
	}
	if hero := battle.GetParticipant("1"); !hero.IsAlive || hero.CurrentHP != 1 {
		t.Fatalf("hero alive = %v with %d HP, want alive with 1", hero.IsAlive, hero.CurrentHP)
	}
	rounds := BuildPlaybackRounds(result.Actions)
	if len(rounds) != 2 || rounds[0][0]["bid"] != 10130 || rounds[1][0]["bid"] != 10170 || rounds[1][0]["delay"] != 1000 {
		t.Fatalf("rounds = %v, want the steps away and then a second of fading", rounds)
	}
}

func TestFlee_ComesBeforeAFasterEnemy(t *testing.T) {
	battle, tp := fleeBattle(t)
	assertFled(t, battle, tp.ProcessRound())
}

func TestFlee_IsNotHeldBackByStates(t *testing.T) {
	for _, state := range []StatusEffectType{StatusSleep, StatusDizzy, StatusPoison, StatusConfusion} {
		battle, tp := fleeBattle(t)
		tp.ApplyStatusEffect("1", &StatusEffect{Type: state, Duration: 3, Power: 100})
		assertFled(t, battle, tp.ProcessRound())
	}
}

func TestFlee_OneActorAtATime(t *testing.T) {
	battle, tp := fleeBattle(t)
	assertFled(t, battle, tp.ProcessNextActor())
}
