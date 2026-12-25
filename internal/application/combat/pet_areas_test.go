package combat

import (
	"testing"

	domaincombat "mcgame-server/internal/domain/combat"
	"mcgame-server/internal/gamedata/models"
)

func TestDivineSkillWithoutAnAreaStillHitsItsTargets(t *testing.T) {
	cases := []struct {
		code    string
		area    float64
		targets float64
		want    domaincombat.AreaType
	}{
		{"SKILL702048", -1, 10, domaincombat.AreaRandom},
		{"SKILL702048", -1, 1, domaincombat.AreaNone},
		{"SKILL702048", 2, 5, domaincombat.AreaHorizontal},
		{"SKILL701707", -1, 5, domaincombat.AreaNone},
	}
	for _, tc := range cases {
		info := buildSkillInfoFromGamedata(&models.SkillTemplate{ID: 1, CodeName: tc.code, AreaAttack: tc.area, TargetNum: tc.targets, TargetType: 4, Type: gamedataTypeClose}, nil)
		if info.AreaType != tc.want || info.AreaSize != int(tc.targets) {
			t.Errorf("%+v: area %q size %d", tc, info.AreaType, info.AreaSize)
		}
	}
}
