package combat

import (
	"testing"

	domaincombat "mcgame-server/internal/domain/combat"
	"mcgame-server/internal/gamedata/models"
)

func TestHunterSwiftGuardWorksOnlyOnTheOwnPet(t *testing.T) {
	team := models.SkillTemplate{ID: 3435, CodeName: "SKILL467201", AreaAttack: 4, TargetNum: 10, TargetType: 8, Type: gamedataTypeStateAdd}
	if info := buildSkillInfoFromGamedata(&team, nil); info.CombatTarget != domaincombat.TargetSelfPet {
		t.Errorf("target = %v, want the own pet", info.CombatTarget)
	}
	team.CodeName = "SKILL517101"
	if info := buildSkillInfoFromGamedata(&team, nil); info.CombatTarget == domaincombat.TargetSelfPet {
		t.Error("the skill of the boss must stay as it is")
	}
}
