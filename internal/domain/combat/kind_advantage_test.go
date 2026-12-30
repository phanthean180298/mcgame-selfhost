package combat

import (
	"math"
	"testing"

	"mcgame-server/internal/domain/skill"
)

func TestKindPoints(t *testing.T) {
	for _, c := range []struct {
		attacker, defender int
		want               float64
	}{
		{kindDevil, kindPlant, 30}, {kindPlant, kindDragon, 30}, {kindDragon, kindBeast, 30}, {kindBeast, kindHuman, 30},
		{kindHuman, kindMachine, 30}, {kindMachine, kindDevil, 30}, {kindDevil, kindMachine, -30},
		{kindDevil, kindDragon, 15}, {kindDragon, kindHuman, 15}, {kindHuman, kindDevil, 15}, {kindPlant, kindBeast, 15},
		{kindBeast, kindMachine, 15}, {kindMachine, kindPlant, 15}, {kindBeast, kindPlant, -15},
		{kindBoss, kindDevil, 20}, {kindDragon, kindBoss, -20}, {kindBoss, kindBoss, 0}, {kindDevil, kindDevil, 0},
		{0, kindDevil, 0}, {kindBoss, 0, 0},
	} {
		if got := kindPoints(&Participant{Kind: c.attacker}, &Participant{Kind: c.defender}); got != c.want {
			t.Errorf("%d on %d: %v, want %v", c.attacker, c.defender, got, c.want)
		}
	}
}

func TestKindChangesDamageAndDebuffs(t *testing.T) {
	blow := &skill.SkillTemplate{ID: 1, SkillType: skill.SkillTypePhysical, Range: 2, Multiplier: 1}
	attacker, defender := effectFighter("a", SidePlayer, 10), effectFighter("b", SideEnemy, 0)
	attacker.Attack, attacker.Critical, defender.Defense = 100000, 0, 0
	mean := func() float64 {
		total := 0
		for range 2000 {
			total += CalculateDamageWithPosition(attacker, defender, blow, 1000).Damage
		}
		return float64(total) / 2000
	}
	plain := mean()
	attacker.Kind, defender.Kind = kindDevil, kindPlant
	if share := mean() / plain; math.Abs(share-1.3) > 0.03 {
		t.Errorf("damage x %.3f, want 1.3", share)
	}
	if rate := debuffRate(0.5, attacker, defender); math.Abs(rate-0.8) > 1e-9 {
		t.Errorf("debuff rate %v, want 0.8", rate)
	}
}
