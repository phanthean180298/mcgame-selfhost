package combat

import (
	"testing"

	"mcgame-server/internal/gamedata/models"
)

func TestClassFigureFollowsTheClientGender(t *testing.T) {
	archer := &models.ClassTemplate{
		ResCodeMale: 2050070000005, ResCodeFemale: 2050080000005,
		IconCodeMale: 3050070000005, IconCodeFemale: 3050080000005,
	}
	cases := []struct {
		name      string
		gender    int
		res, icon int
	}{
		{"0 is male", 0, 2050070000005, 3050070000005},
		{"1 is female", 1, 2050080000005, 3050080000005},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			res, icon := classFigure(archer, c.gender)
			if res != c.res || icon != c.icon {
				t.Fatalf("figure %d portrait %d, want %d and %d", res, icon, c.res, c.icon)
			}
		})
	}
}
