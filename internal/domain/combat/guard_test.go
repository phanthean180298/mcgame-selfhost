// Guarding an ally and sharing pain between master and pet.
package combat

import (
	"testing"

	"mcgame-server/internal/domain/skill"
	"mcgame-server/internal/domain/stats"
)

func guardFight(info *SkillInfo) (*TurnProcessor, map[string]*Participant) {
	battle := NewBattle(BattleTypePVE, 1)
	fighters := map[string]*Participant{
		"owner": fighter("1", 1, ParticipantTypeCharacter, SidePlayer, 10),
		"pet":   fighter("1_pet", 11, ParticipantTypePet, SidePlayer, 15),
		"enemy": fighter("npc", 3, ParticipantTypeCreature, SideEnemy, 0),
	}
	fighters["pet"].OwnerID = 1
	for _, p := range fighters {
		p.MaxHP, p.CurrentHP, p.Attack, p.Hit = testHP, testHP, 100, 1000
		battle.AddParticipant(p)
	}
	battle.Start()
	return NewTurnProcessor(battle, oneSkill{info}), fighters
}

func guardInfo() *SkillInfo {
	return &SkillInfo{
		Template: &skill.SkillTemplate{ID: 1, SkillType: skill.SkillTypeBuff}, CombatTarget: TargetTeam, AreaSize: 1, Support: true,
		Rule: &SkillRule{}, Buff: &BuffRule{ID: -1, Rate: 100, Rounds: 1, Good: true, Guard: true, Props: []BuffProp{{Prop: stats.PropPhysDef, Size: -50}}},
	}
}

func TestGuardTakesThePhysicalBlow(t *testing.T) {
	tp, f := guardFight(guardInfo())
	tp.executeSkill(f["pet"], &BattleCommand{TargetID: "1", SkillID: 1})
	tp.skillGetter = oneSkill{strikeInfo(SkillRule{MinRate: 1, MaxRate: 1}, nil)}
	tp.skillGetter.GetSkillInfo(1).Template.SkillType = skill.SkillTypePhysical
	tp.skillGetter.GetSkillInfo(1).Template.Multiplier = 1
	tp.executeAttack(f["enemy"], &BattleCommand{TargetID: "1"})
	if f["owner"].CurrentHP != testHP || f["pet"].CurrentHP == testHP {
		t.Fatalf("owner %d, pet %d", f["owner"].CurrentHP, f["pet"].CurrentHP)
	}
	f["pet"].endGuard()
	tp.executeAttack(f["enemy"], &BattleCommand{TargetID: "1"})
	if f["owner"].CurrentHP == testHP {
		t.Error("the guard stayed after its end")
	}
}

func TestMagicPassesTheGuard(t *testing.T) {
	tp, f := guardFight(guardInfo())
	tp.executeSkill(f["pet"], &BattleCommand{TargetID: "1", SkillID: 1})
	tp.skillGetter = oneSkill{strikeInfo(SkillRule{MinRate: 1, MaxRate: 1}, nil)}
	f["enemy"].MagicAttack = 100
	tp.executeSkill(f["enemy"], &BattleCommand{TargetID: "1", SkillID: 1})
	if f["owner"].CurrentHP == testHP || f["pet"].CurrentHP != testHP {
		t.Errorf("owner %d, pet %d", f["owner"].CurrentHP, f["pet"].CurrentHP)
	}
}

func TestPainIsSharedBothWays(t *testing.T) {
	tp, f := guardFight(guardInfo())
	shared := &BuffRule{ID: 5, Rounds: 3}
	shared.Add(EffectSharePain, 75)
	tp.holdBuff(f["owner"], f["owner"], shared)
	tp.holdBuff(f["owner"], f["pet"], shared)
	if left := tp.sharePain(f["owner"], 100); left != 25 || f["pet"].CurrentHP != testHP-75 {
		t.Errorf("left %d, pet %d", left, f["pet"].CurrentHP)
	}
	f["owner"].CurrentHP = 11
	if left := tp.sharePain(f["pet"], 100); left != 90 || f["owner"].CurrentHP != 1 {
		t.Errorf("left %d, owner %d", left, f["owner"].CurrentHP)
	}
}
