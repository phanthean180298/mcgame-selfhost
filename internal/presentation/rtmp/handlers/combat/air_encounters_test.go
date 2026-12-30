package combat

import (
	"testing"

	"mcgame-server/internal/gamedata/models"
)

func TestTheGroundAndTheAirHaveMonstersOfTheirOwn(t *testing.T) {
	ground, air := &models.MapCreatureTemplate{Cid: 1, BattleMode: 1}, &models.MapCreatureTemplate{Cid: 2, BattleMode: 2}
	boss := &models.MapCreatureTemplate{Cid: 3, BattleMode: 2, BossFlag: 2}
	open, safe := &models.MapTemplate{AirSafe: -1}, &models.MapTemplate{AirSafe: 1}
	cases := map[string]struct {
		place    *models.MapTemplate
		all      []*models.MapCreatureTemplate
		isFlying bool
		want     int
	}{
		"on foot":                       {open, []*models.MapCreatureTemplate{ground, boss}, false, 1},
		"on foot under a safe sky":      {safe, []*models.MapCreatureTemplate{ground}, false, 1},
		"on foot where the air is full": {open, []*models.MapCreatureTemplate{air}, false, 0},
		"on foot where both live":       {open, []*models.MapCreatureTemplate{ground, air, boss}, false, 1},
		"flying over ground monsters":   {open, []*models.MapCreatureTemplate{ground}, true, 0},
		"flying among air monsters":     {open, []*models.MapCreatureTemplate{ground, air, boss}, true, 1},
		"flying in a safe sky":          {safe, []*models.MapCreatureTemplate{air}, true, 0},
	}
	for name, c := range cases {
		if got := creaturesInReach(c.place, c.all, c.isFlying); len(got) != c.want {
			t.Errorf("%s: %d kinds of monsters, want %d", name, len(got), c.want)
		}
	}
}
