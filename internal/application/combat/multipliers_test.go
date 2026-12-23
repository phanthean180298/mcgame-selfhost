// Tests for the dashboard reward multipliers.
package combat

import "testing"

type fixedMultipliers struct{ exp, drop, gold float64 }

func (f fixedMultipliers) ExpMultiplier() float64  { return f.exp }
func (f fixedMultipliers) DropMultiplier() float64 { return f.drop }
func (f fixedMultipliers) GoldMultiplier() float64 { return f.gold }

func TestRewardMultipliers(t *testing.T) {
	s := &Service{}
	if s.scaleExp(100) != 100 || s.scaleGold(100) != 100 || s.scaleDropRate(100) != 100 {
		t.Fatal("rewards must not change without multipliers")
	}
	s.SetRewardMultipliers(fixedMultipliers{exp: 2, drop: 3, gold: 0.5})
	if got := s.scaleExp(100); got != 200 {
		t.Fatalf("exp = %d", got)
	}
	if got := s.scaleGold(100); got != 50 {
		t.Fatalf("gold = %d", got)
	}
	if got := s.scaleDropRate(40000); got != maxLootRate {
		t.Fatalf("drop rate = %d, want the cap", got)
	}
	s.SetRewardMultipliers(fixedMultipliers{exp: 1000, drop: -1, gold: 0})
	if s.scaleExp(100) != 100 || s.scaleDropRate(100) != 100 || s.scaleGold(100) != 0 {
		t.Fatal("out-of-range values must count as 1, zero must switch the reward off")
	}
}
