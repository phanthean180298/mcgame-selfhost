// Open-sourced by BaoLT

package statfeature

import (
	"testing"

	domainpet "mcgame-server/internal/domain/pet"
)

func TestAddSoulBonus_RoutesByPropertyKind(t *testing.T) {
	bonuses := domainpet.NewSkillStatBonuses()
	addSoulBonus(&bonuses, 4, 1200)
	addSoulBonus(&bonuses, 32, 15)
	addSoulBonus(&bonuses, 61, 1500)
	addSoulBonus(&bonuses, 999, 7)

	if bonuses.Direct[4] != 1200 {
		t.Errorf("attack = %v, want 1200", bonuses.Direct[4])
	}
	if bonuses.Named["finalDebuffSuccRate"] != 15 {
		t.Errorf("debuff hit = %v, want 15", bonuses.Named["finalDebuffSuccRate"])
	}
	if bonuses.Named["finalResiDefy"] != 15 {
		t.Errorf("resist pierce = %v, want 15", bonuses.Named["finalResiDefy"])
	}
	if len(bonuses.Direct) != 1 || len(bonuses.Named) != 2 {
		t.Errorf("an unknown property must add nothing: %+v", bonuses)
	}
}

func TestPetOpenSoulSlots(t *testing.T) {
	for level, want := range map[int]int{79: 0, 80: 5, 99: 5, 100: 6, 120: 7, 140: 8, 160: 8} {
		if got := domainpet.OpenSoulSlots(level); got != want {
			t.Errorf("level %d opens %d slots, want %d", level, got, want)
		}
	}
}
