package pet

import (
	"testing"

	"mcgame-server/internal/gamedata/models"
)

func TestInnateRatesOfTheTableAreOnThePet(t *testing.T) {
	plain := models.CreatureTemplate{ID: 1, AttStrength: 10, AttAgility: 10, AptAgility: 1000, GrowBase: 1}
	gifted := plain
	gifted.PropCombo, gifted.PropCounter, gifted.PropDefy, gifted.PropReborn, gifted.ResiDefy = 35, 10, 8, 5, 3
	gifted.PropHit, gifted.PropDodge, gifted.PropSpeed, gifted.PropCritical = 30, 8, 70, 9
	before, after := NewPetFromCreature(1, &plain), NewPetFromCreature(1, &gifted)
	for key, want := range map[string]int{
		"finalCombo": 35, "finalCounter": 10, "finalDefy": 8, "finalRebornRate": 5, "finalResiDefy": 3,
		"finalHit": 30, "finalDodge": 8, "finalSpeed": 70, "finalCritical": 9, "finalAttack": 0,
	} {
		if got := petCombatStatIntValue(after.Property, key) - petCombatStatIntValue(before.Property, key); got != want {
			t.Errorf("%s: %d more, want %d", key, got, want)
		}
	}
	after.RecalculateStats()
	if got := petCombatStatIntValue(after.Property, "finalCombo"); got != 35 {
		t.Errorf("combo after a second calculation: %d", got)
	}
}
