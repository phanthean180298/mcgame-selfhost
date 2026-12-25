// Health of ordinary monsters on the maps: a share of what a pet of the level has, never more than before.
package combat

import (
	"testing"

	"mcgame-server/internal/gamedata/models"
)

func desertGiant() *models.CreatureTemplate {
	return &models.CreatureTemplate{AttStamina: 9, AptStamina: 2300, GrowBase: 0.8, Life: 3500, AttStrength: 10}
}

func TestWildMonsterHealthGrowsLikeAPet(t *testing.T) {
	creature := desertGiant()
	wild, boss := WildCreatureStats(creature, 60, 0), WildCreatureStats(creature, 60, 2)
	if want := 684; wild.Life != want {
		t.Errorf("HP at level 60 = %d, want %d", wild.Life, want)
	}
	if plain := CalculateCreatureStats(creature, 60); boss.Life != plain.Life || wild.Attack != plain.Attack {
		t.Errorf("a boss keeps %d HP, got %d; attack stays %d, got %d", plain.Life, boss.Life, plain.Attack, wild.Attack)
	}
}

func TestWildMonsterNeverGetsMoreHealth(t *testing.T) {
	creature := desertGiant()
	for level := 1; level <= 160; level++ {
		if wild, old := WildCreatureStats(creature, level, 0), CalculateCreatureStats(creature, level); wild.Life > old.Life {
			t.Fatalf("level %d: %d HP, had %d", level, wild.Life, old.Life)
		}
	}
	strong := WildCreatureStats(creature, 60, 0)
	if weak := NormalizeEncounterTemplateForPlayer(strong, 20); weak.Life > strong.Life {
		t.Errorf("a weaker copy has %d HP, the monster %d", weak.Life, strong.Life)
	}
}
