package pet

import (
	"testing"

	domainpet "mcgame-server/internal/domain/pet"
)

func TestMergeKeepsBonusesSizedByThePet(t *testing.T) {
	base, extra := domainpet.NewSkillStatBonuses(), domainpet.NewSkillStatBonuses()
	base.AddTextPassive("SKILL486701", 1)
	base.AddTextPassive("SKILL487701", 2)
	extra.AddGrowth(1, 50)
	merged := mergePetSkillBonuses(base, extra)
	if merged.Growth[1] != 500 || merged.Growth[2] != 300 || merged.SpellPerSpirit != 0.1 {
		t.Fatalf("got %+v", merged)
	}
}
