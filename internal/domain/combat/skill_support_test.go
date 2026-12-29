package combat

import (
	"testing"

	"mcgame-server/internal/domain/skill"
)

func TestStateThatDoesNotTakeOnABossIsNoMiss(t *testing.T) {
	const charm, cost = 4742, 20
	battle := NewBattle(BattleTypePVE, 1)
	actor := fighter("1", 1, ParticipantTypeCharacter, SidePlayer, 10)
	actor.CurrentSP = 100
	boss := fighter("npc_0", 9, ParticipantTypeCreature, SideEnemy, 0)
	boss.BossFlag = 1
	battle.AddParticipant(actor)
	battle.AddParticipant(boss)
	tp := NewTurnProcessor(battle, &fakeSkillGetter{infos: map[int]*SkillInfo{charm: {
		Template:     &skill.SkillTemplate{ID: charm, Name: "Mê Tâm", SPCost: cost},
		CombatTarget: TargetEnemy, AreaSize: 1, Support: true, Buff: &BuffRule{ID: 1, NoBoss: true, Rate: 100, Rounds: 2},
	}}})

	actions := tp.castSkill(actor, &BattleCommand{ActorID: "1", TargetID: "0", SkillID: charm})

	if len(actions) == 0 || actions[0].IsMiss || actions[0].SourceState[stateNoBlow] != true {
		t.Fatalf("actions = %+v, want a cast told as no blow", actions)
	}
	if len(actions[0].TargetState) != 0 {
		t.Fatalf("the boss took the state: %v", actions[0].TargetState)
	}
}
