package pet

import (
	"testing"

	"mcgame-server/internal/domain/stats"
)

func TestShiftMovesBaseStatsByTheTextOfLevelThree(t *testing.T) {
	base := stats.Result{MaxHP: 1000, MaxMP: 2000, Attack: 100, MagicAttack: 1000, Hit: 100, Dodge: 100}
	got := shiftBaseStats(base, 90)
	want := stats.Result{MaxHP: 2800, MaxMP: 1100, Attack: 1030, MagicAttack: 100, Hit: 207, Dodge: 10}
	if got != want {
		t.Fatalf("got %+v, want %+v", got, want)
	}
	if shiftBaseStats(base, 0) != base {
		t.Fatal("a pet without the skill must keep its stats")
	}
}

func TestMajestyAddsCriticalAndSpeed(t *testing.T) {
	bonuses := NewSkillStatBonuses()
	bonuses.AddTextPassive(majestySkillCode, 3)
	if bonuses.Direct[propCritBonus] != 15 || bonuses.Direct[propSpeedBonus] != 300 {
		t.Fatalf("got %v", bonuses.Direct)
	}
}

func TestResistPassivesReachTheNamedProperties(t *testing.T) {
	bonuses := NewSkillStatBonuses()
	bonuses.AddTextPassive(blessingCode, 2)
	bonuses.AddTextPassive(calmSoulCode, 3)
	if bonuses.Named["finalResiDebuff"] != 7 || bonuses.Named["finalResiRage"] != 15 {
		t.Fatalf("got %v", bonuses.Named)
	}
}
