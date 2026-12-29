// The table is written out a second time in the order of the columns of the source, so that a slip in either place shows.
package pet

import (
	"testing"

	"mcgame-server/internal/domain/stats"
	"mcgame-server/internal/gamedata/models"
)

var hiddenKeys = []string{
	"finalResiCritical", "finalReduceHurt1", "finalReduceHurt2",
	"finalResiDizzy", "finalResiConfusion", "finalResiLight", "finalResiSleep", "finalResiPoison", "finalResiRage",
}

func TestHiddenRatesAreThoseOfTheReferenceTable(t *testing.T) {
	want := map[int][9]int{
		2145: {0, 10, 10, 5, 5, 0, 5, 0, 0}, 1672: {0, 20, 20, 10, 42, 10, 35, 0, 0}, 1270: {0, 5, 5, 0, 40, 0, 0, 0, 0},
		1177: {0, 5, 5, 30, 30, 30, 30, 30, 30}, 1151: {0, 70, 70, 0, 0, 0, 0, 0, 0}, 1088: {0, 10, 10, 0, 60, 5, 10, 0, 0},
		953: {0, 10, 10, 5, 5, 5, 5, 0, 5}, 903: {0, 20, 20, 5, 40, 5, 30, 0, 0}, 876: {8, 40, 40, 8, 8, 0, 8, 15, 15},
		735: {0, 5, 5, 0, 0, 0, 0, 0, 0}, 487: {0, 70, 70, 5, 0, 5, 7, 0, 0}, 87: {0, 10, 10, 5, 0, 5, 7, 0, 0},
		20: {0, 10, 10, 5, 0, 5, 7, 0, 0}, 2071: {0, 20, 20, 0, 0, 0, 0, 0, 0}, 776: {0, 35, 35, 0, 0, 0, 0, 0, 0},
		722: {0, 10, 10, 0, 0, 0, 0, 0, 0}, 486: {0, 70, 70, 5, 0, 5, 7, 0, 0}, 447: {0, 15, 0, 2, 2, 2, 2, 0, 0},
		367: {0, 10, 10, 0, 0, 0, 0, 0, 0}, 363: {0, 5, 5, 0, 0, 0, 0, 0, 0}, 71: {0, 10, 10, 5, 0, 5, 7, 0, 0},
		19: {0, 10, 10, 5, 0, 5, 7, 0, 0}, 488: {0, 10, 10, 5, 0, 5, 7, 5, 5}, 721: {0, 10, 10, 0, 0, 0, 0, 0, 0},
		728: {0, 15, 15, 0, 0, 0, 0, 0, 0}, 2246: {0, 15, 15, 15, 0, 15, 0, 0, 0},
	}
	if len(want) != len(hiddenPets) {
		t.Fatalf("%d pets in the table, want %d", len(hiddenPets), len(want))
	}
	for id, row := range want {
		p := NewPetFromCreature(1, &models.CreatureTemplate{ID: int64(id), GrowBase: 1})
		p.RecalculateStats()
		for i, key := range hiddenKeys {
			if got := petCombatStatIntValue(p.Property, key); got != row[i] {
				t.Errorf("pet %d %s: %d, want %d", id, key, got, row[i])
			}
		}
	}
}

func TestFormsOfAPetShareItsHiddenRates(t *testing.T) {
	seen := map[int]string{}
	for _, entry := range hiddenPets {
		for _, id := range entry.ids {
			if other, twice := seen[id]; twice {
				t.Errorf("%d stands with %s and %s", id, other, entry.name)
			}
			seen[id] = entry.name
			if hiddenRatesByID[id] != entry.rates {
				t.Errorf("%s %d differs", entry.name, id)
			}
		}
	}
}

func TestHiddenRatesReachTheFightAndAddToBonuses(t *testing.T) {
	p := NewPetFromCreature(1, &models.CreatureTemplate{ID: 447, GrowBase: 1})
	bonuses := NewSkillStatBonuses()
	bonuses.AddDirect(15, 4)
	p.SetSkillBonuses(bonuses)
	p.RecalculateStats()
	fight := p.Effective()
	if got := fight.Get(stats.PropPhysDmgCut); got != 190 {
		t.Errorf("physical cut %d per mille, want 190", got)
	}
	if got := fight.Get(stats.PropMagDmgCut); got != 0 {
		t.Errorf("magic cut %d, want 0", got)
	}
	plain := NewPetFromCreature(1, &models.CreatureTemplate{ID: 1, GrowBase: 1})
	for _, key := range hiddenKeys {
		if got := petCombatStatIntValue(plain.Property, key); got != 0 {
			t.Errorf("a pet outside the table has %s %d", key, got)
		}
	}
}
