package combat

import (
	"testing"

	appbuff "mcgame-server/internal/application/buff"
	"mcgame-server/internal/gamedata/models"
)

func TestRateWithBooks(t *testing.T) {
	cases := []struct {
		rate  float64
		rules appbuff.EncounterRules
		want  float64
	}{
		{0.1, appbuff.EncounterRules{}, 0.1},
		{0.1, appbuff.EncounterRules{Sure: true}, 1},
		{0, appbuff.EncounterRules{Sure: true}, 0},
		{0.1, appbuff.EncounterRules{None: true, Sure: true}, 0},
	}
	for _, c := range cases {
		if got := rateWithBooks(c.rate, c.rules); got != c.want {
			t.Errorf("rate %v with %+v = %v, want %v", c.rate, c.rules, got, c.want)
		}
	}
}

func TestBookOfFullMonstersFillsTheSideOfTheMap(t *testing.T) {
	cases := []struct {
		place *models.MapTemplate
		want  int
	}{
		{nil, 10},
		{&models.MapTemplate{}, 10},
		{&models.MapTemplate{BasicMaxNum: 10}, 10},
		{&models.MapTemplate{BasicMaxNum: 4}, 4},
		{&models.MapTemplate{BasicMaxNum: 30}, 10},
	}
	for _, c := range cases {
		if got := fullEncounterEnemies(c.place); got != c.want {
			t.Errorf("%+v gives %d monsters, want %d", c.place, got, c.want)
		}
	}
}
