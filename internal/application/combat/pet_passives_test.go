package combat

import (
	"testing"

	"mcgame-server/internal/domain/combat"
	"mcgame-server/internal/gamedata/models"
)

func passiveSkill(id int, code string, level int) *models.SkillTemplate {
	return &models.SkillTemplate{ID: int64(id), CodeName: code, Level: float64(level)}
}

func TestChaseUsesTheFormAndLevelOfTheKillingSkill(t *testing.T) {
	buffs := passiveBuffsOf([]*models.SkillTemplate{
		passiveSkill(6719, "SKILL701899", 2), passiveSkill(6723, "SKILL701900", 3),
	})
	if len(buffs) != 1 || buffs[0].TriggerSkillID != 6719 || buffs[0].SkillID != 6747 || buffs[0].Percent != 3 || !buffs[0].MiddleFirst {
		t.Fatalf("got %+v", buffs)
	}
}

func TestStrikeBackPrefersThePetsOwnForm(t *testing.T) {
	passive := passiveSkill(6362, "SKILL701788", 2)
	if got := passiveBuffsOf([]*models.SkillTemplate{passive}); got[0].SkillID != 6366 || got[0].Chance != 44 {
		t.Fatalf("got %+v", got)
	}
	own := passiveSkill(6373, "SKILL701792", 3)
	if got := passiveBuffsOf([]*models.SkillTemplate{passive, own}); got[0].SkillID != 6373 {
		t.Fatalf("got %+v", got)
	}
}

func TestStrikeBackStaysWithTheGemForms(t *testing.T) {
	gemPassive := passiveSkill(60746, "SKILL1000746", 3)
	got := passiveBuffsOf([]*models.SkillTemplate{gemPassive, passiveSkill(60720, "SKILL1000720", 3)})
	if len(got) != 1 || got[0].Effect != combat.EffectStrikeBack || got[0].SkillID != 60720 || got[0].Chance != 65 {
		t.Fatalf("got %+v", got)
	}
	plain := passiveSkill(6363, "SKILL701788", 3)
	if got := passiveBuffsOf([]*models.SkillTemplate{plain, passiveSkill(60721, "SKILL1000721", 3)}); got[0].SkillID != 60721 || got[0].Chance != 50 {
		t.Fatalf("got %+v", got)
	}
}

func TestGuardWorksInTheFirstRoundOnlyAndUnknownPassivesStayClosed(t *testing.T) {
	buffs := passiveBuffsOf([]*models.SkillTemplate{
		passiveSkill(6931, "SKILL702011", 3), passiveSkill(5949, "SKILL536674", 3),
	})
	if len(buffs) != 1 || buffs[0].Effect != combat.EffectGuardWeakest || buffs[0].Percent != 20 || buffs[0].Cycle != wholeBattle {
		t.Fatalf("got %+v", buffs)
	}
}

func TestJudgementNeedsTheThunderSkillAndFreshStartHasItsNumbers(t *testing.T) {
	judgement := passiveSkill(7049, judgementCode, 3)
	if got := passiveBuffsOf([]*models.SkillTemplate{judgement}); len(got) != 0 {
		t.Fatalf("without the thunder skill: %+v", got)
	}
	got := passiveBuffsOf([]*models.SkillTemplate{judgement, passiveSkill(7044, "SKILL702056", 1), passiveSkill(6752, freshStartCode, 2)})
	if len(got) != 2 {
		t.Fatalf("got %+v", got)
	}
	if got[0].TriggerSkillID != 7044 || got[0].SkillID != 7056 || got[0].State.ID != 893 || got[0].State.Rate != 150 || got[0].State.Rounds != 2 {
		t.Errorf("taunt %+v", got[0].State)
	}
	if got[1].Chance != 30 || got[1].State.Props[0].Size != 120 {
		t.Errorf("fresh start %+v", got[1])
	}
}

func TestSecretStrikeFollowsTheBeastStrikeInAnyForm(t *testing.T) {
	secret := passiveSkill(7033, hiddenStrikeCode, 2)
	if got := passiveBuffsOf([]*models.SkillTemplate{secret}); len(got) != 0 {
		t.Fatalf("without the beast strike: %+v", got)
	}
	got := passiveBuffsOf([]*models.SkillTemplate{secret, passiveSkill(7024, "SKILL702047", 2)})
	if len(got) != 1 || got[0].TriggerSkillID != 7024 || got[0].SkillID != hiddenStrikeID || got[0].Percent != 3 || got[0].Chance != 60 || got[0].MiddleFirst {
		t.Fatalf("got %+v", got)
	}
	blow := &models.SkillTemplate{ID: hiddenStrikeID, CodeName: hiddenBlowCode, Level: 1, Type: 1}
	if rule := buildSkillRule(blow); rule.MinRate != 1.5 || rule.MaxRate != 1.5 {
		t.Fatalf("blow %+v", rule)
	}
}
