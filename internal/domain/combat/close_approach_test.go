package combat

import (
	"slices"
	"testing"

	"mcgame-server/internal/domain/skill"
)

const (
	rushSkill  = 1746
	breakSkill = 1098
	boltSkill  = 77
)

func closeBattle(t *testing.T) (tp *TurnProcessor, warrior, foe *Participant) {
	t.Helper()
	tp, warrior, _, foe, _ = boundBattle(100)
	infos := tp.skillGetter.(*fakeSkillGetter).infos
	infos[rushSkill] = &SkillInfo{Template: &skill.SkillTemplate{ID: rushSkill, Name: "Xung Kích", SkillType: skill.SkillTypePhysical, Multiplier: 1, Range: 1}, CombatTarget: TargetEnemy, AreaType: AreaRandom, AreaSize: 2, Close: true}
	infos[breakSkill] = &SkillInfo{Template: &skill.SkillTemplate{ID: breakSkill, Name: "Phá Toái", SkillType: skill.SkillTypePhysical, Multiplier: 1, Range: 1}, CombatTarget: TargetEnemy, AreaSize: 1, Close: true}
	infos[boltSkill] = &SkillInfo{Template: &skill.SkillTemplate{ID: boltSkill, Name: "Hỏa Cầu", SkillType: skill.SkillTypeMagic, Multiplier: 1, Range: 2}, CombatTarget: TargetEnemy, AreaType: AreaRandom, AreaSize: 2}
	return tp, warrior, foe
}

func castOf(rounds [][]map[string]interface{}) map[string]interface{} {
	return rounds[0][0]["sSObj"].(map[string]interface{})
}

func TestACloseSkillOnSeveralTellsThatItIsStruckBesideThem(t *testing.T) {
	tp, warrior, _ := closeBattle(t)
	if cast := castOf(BuildPlaybackRounds(order(tp, warrior, rushSkill, "foe"))); cast[stateNear] != true || cast["skill"] != "Xung Kích" {
		t.Errorf("the cast of the close skill: %v", cast)
	}
	tp, warrior, _ = closeBattle(t)
	if cast := castOf(BuildPlaybackRounds(order(tp, warrior, boltSkill, "foe"))); cast[stateNear] != nil {
		t.Errorf("a skill from afar stays where it is: %v", cast)
	}
}

func TestACloseSkillAtABoundOneIsWalkedAndDoesNothing(t *testing.T) {
	for _, skillID := range []int{breakSkill, rushSkill} {
		tp, warrior, foe := closeBattle(t)
		order(tp, warrior, lockSkill, "foe")
		before := foe.CurrentHP
		kinds := []ActionType{}
		for _, action := range order(tp, warrior, skillID, "foe") {
			kinds = append(kinds, action.ActionType)
			if action.ActionType == ActionTypeSkill && (action.TargetID != "foe" || !action.IsMiss || action.ActionTypeToBehavior() != 3) {
				t.Errorf("skill %d: the blow is %+v", skillID, action)
			}
		}
		if want := []ActionType{ActionTypeTurnTo, ActionTypeMoveToTarget, ActionTypeSkill, ActionTypeBack, ActionTypeTurnBack}; !slices.Equal(kinds, want) {
			t.Errorf("skill %d: %v, want %v", skillID, kinds, want)
		}
		if foe.CurrentHP != before {
			t.Errorf("skill %d hurt the bound one", skillID)
		}
	}
}
