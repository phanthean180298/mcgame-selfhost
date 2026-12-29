package main

import (
	"strings"
	"testing"

	domainitem "mcgame-server/internal/domain/item"
	domainpet "mcgame-server/internal/domain/pet"
	domainfeature "mcgame-server/internal/domain/statfeature"
	"mcgame-server/internal/gamedata/models"
)

func expectFault(t *testing.T, name, want string, got ...string) {
	t.Helper()
	text := strings.Join(got, "; ")
	if want == "" && text != "" || !strings.Contains(text, want) {
		t.Errorf("%s: got %q, want %q", name, text, want)
	}
}

func TestClassRankFollowsThePromotionQuests(t *testing.T) {
	for level, want := range map[int]int{9: 0, 10: 1, 39: 1, 40: 2, 50: 2, 79: 2, 80: 3, 118: 3, 119: 4, 120: 4, 149: 4, 150: 5, 160: 5} {
		if got := classRankAt(level); got != want {
			t.Errorf("level %d: rank %d, want %d", level, got, want)
		}
	}
}

func TestSkillsStopAtLevelAndClassRank(t *testing.T) {
	cases := []struct {
		name string
		who  owner
		row  models.SkillTemplate
		want string
	}{
		{"level 5 at 50", owner{level: 50}, models.SkillTemplate{Level: 5, ReqLevel: 40, ReqCL: 2}, ""},
		{"level 7 at 50", owner{level: 50}, models.SkillTemplate{Level: 7, ReqLevel: 40, ReqCL: 3}, "class rank 3"},
		{"level 10 at 120", owner{level: 120}, models.SkillTemplate{Level: 10, ReqLevel: 85, ReqCL: 5}, "class rank 5"},
		{"level 10 at 160", owner{level: 160}, models.SkillTemplate{Level: 10, ReqLevel: 85, ReqCL: 5}, ""},
		{"character too low", owner{level: 50}, models.SkillTemplate{Level: 1, ReqLevel: 80}, "level 80"},
		{"rebirth skill", owner{level: 160}, models.SkillTemplate{Level: 10, ReqLevel: 120, ReqCL: 10}, "rebirth"},
		{"rebirth skill of a reborn", owner{level: 160, reborn: true}, models.SkillTemplate{Level: 10, ReqLevel: 120, ReqCL: 10}, ""},
	}
	for _, tc := range cases {
		expectFault(t, tc.name, tc.want, tc.who.skillFault(&tc.row))
	}
}

func TestGearKeepsTheRulesOfItsKind(t *testing.T) {
	sublimated := `{"sublimeId":50}`
	low, high := owner{level: 50}, owner{level: 120}
	cases := []struct {
		name string
		who  owner
		tpl  models.EquiptTemplateTemplate
		it   domainitem.Item
		want string
	}{
		{"white glove with stars and gems", low, models.EquiptTemplateTemplate{Kind: 12, Color: -1, ReqLevel: 20}, domainitem.Item{StarLevel: 10, Properties: state{"color": "0", "t1": 62}}, ""},
		{"orange glove", low, models.EquiptTemplateTemplate{Kind: 12, Color: -1, ReqLevel: 20}, domainitem.Item{ColorCode: 5, Properties: state{"color": "4"}}, "no quality"},
		{"glove with a prefix", low, models.EquiptTemplateTemplate{Kind: 12, Color: -1}, domainitem.Item{Properties: state{"color": "0", "preNameType": 5}}, "no quality"},
		{"VIP glove", low, models.EquiptTemplateTemplate{ID: 1131, Kind: 12, Color: -1}, domainitem.Item{}, "VIP"},
		{"orange armour", low, models.EquiptTemplateTemplate{Kind: 3, Color: -1, ReqLevel: 48}, domainitem.Item{ColorCode: 5, StarLevel: 10, Properties: state{"color": "4", "q": 20, "t1": 62}}, ""},
		{"armour of level 48 sublimated", low, models.EquiptTemplateTemplate{Kind: 3, Color: -1, ReqLevel: 48}, domainitem.Item{Properties: state{"flag": sublimated}}, "sublimated"},
		{"weapon of level 50 sublimated", low, models.EquiptTemplateTemplate{Kind: 1, Color: -1, ReqLevel: 50}, domainitem.Item{Properties: state{"flag": sublimated}}, ""},
		{"gear above the level", low, models.EquiptTemplateTemplate{Kind: 3, Color: -1, ReqLevel: 60}, domainitem.Item{}, "level 60"},
		{"pet gear five levels above", low, models.EquiptTemplateTemplate{Kind: 9, Color: -1, ReqLevel: 55}, domainitem.Item{}, ""},
		{"costume with gems", low, models.EquiptTemplateTemplate{Kind: 11, Color: 3}, domainitem.Item{Properties: state{"color": "3", "t1": 62}}, "no holes"},
		{"flyer with stars", low, models.EquiptTemplateTemplate{Kind: 10, Color: 4}, domainitem.Item{StarLevel: 10, Properties: state{"color": "4"}}, "no stars"},
		{"magic weapon in rank 7", low, models.EquiptTemplateTemplate{Kind: 8, Type: 800, MainPropNum1: 1114}, domainitem.Item{StarLevel: 15, ColorCode: 5, Properties: state{"mainPropNum1": 1002}}, ""},
		{"magic weapon in rank 8 too early", low, models.EquiptTemplateTemplate{Kind: 8, Type: 800, MainPropNum1: 1114}, domainitem.Item{StarLevel: 15, ColorCode: 5, Properties: state{"mainPropNum1": 2228}}, "rank 8"},
		{"magic weapon level 20 at 50", low, models.EquiptTemplateTemplate{Kind: 8, Type: 800, MainPropNum1: 1114}, domainitem.Item{StarLevel: 20, ColorCode: 5, Properties: state{"mainPropNum1": 2228}}, "level 100"},
		{"white magic weapon of level 20", high, models.EquiptTemplateTemplate{Kind: 8, Type: 800, MainPropNum1: 1114}, domainitem.Item{StarLevel: 20, Properties: state{"mainPropNum1": 2228}}, "color"},
	}
	for _, tc := range cases {
		expectFault(t, tc.name, tc.want, tc.who.gearFaults(&tc.it, &tc.tpl)...)
	}
}

func TestPetsNeedStarsWithGrowthAndAnOldEnoughOwner(t *testing.T) {
	who, tpl := owner{level: 50}, &models.CreatureTemplate{Name: "Momo", UseLv: 50}
	expectFault(t, "right pet", "", who.petFaults(&domainpet.Pet{Level: 55, UpgradeNum: 12, GrowRateAdd: 1.56}, tpl)...)
	expectFault(t, "empty stars", "without growth", who.petFaults(&domainpet.Pet{Level: 55, UpgradeNum: 12}, tpl)...)
	expectFault(t, "pet above the lead", "level 60", who.petFaults(&domainpet.Pet{Level: 60}, tpl)...)
	expectFault(t, "owner too low", "owner of level 100", who.petFaults(&domainpet.Pet{Level: 55}, &models.CreatureTemplate{UseLv: 100})...)
}

func TestFeaturesOpenByLevelAndRebirth(t *testing.T) {
	expectFault(t, "stars at 50", "level 80", owner{level: 50}.featureFault(domainfeature.FeatureStars))
	expectFault(t, "stars at 120", "", owner{level: 120}.featureFault(domainfeature.FeatureStars))
	expectFault(t, "mount", "rebirth", owner{level: 160}.featureFault(domainfeature.FeatureMount))
	expectFault(t, "mount of a reborn", "", owner{level: 160, reborn: true}.featureFault(domainfeature.FeatureMount))
}
