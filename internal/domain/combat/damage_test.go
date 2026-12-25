// Open-sourced by BaoLT

// Damage formula tests for crit damage normalization.
package combat

import "testing"

func TestCriticalDamageMultiplier_UsesHiddenBaseAndSeparateBonus(t *testing.T) {
	if got := criticalDamageMultiplier(BaseCriticalDamage); got != 1.5 {
		t.Fatalf("criticalDamageMultiplier(150) = %v, want 1.5", got)
	}
	if got := criticalDamageMultiplier(25); got != 1.875 {
		t.Fatalf("criticalDamageMultiplier(25) = %v, want 1.875", got)
	}
	if got := criticalDamageMultiplier(175); got != 1.875 {
		t.Fatalf("criticalDamageMultiplier(175) = %v, want 1.875", got)
	}
}

func TestDefenseReduction(t *testing.T) {
	cases := map[string]struct {
		attacker Participant
		defender ParticipantType
		defense  float64
		isMagic  bool
		want     float64
	}{
		"a beginner's attack is below the scale of the level": {Participant{Level: 10, Attack: 100}, ParticipantTypeCreature, 350, false, 0.5},
		"a defence equal to a strong attack halves the blow":  {Participant{Level: 160, Attack: 736000}, ParticipantTypeCreature, 736000, false, 0.5},
		"a monster's attack is weighed too":                   {Participant{Level: 160, Attack: 736000, EntityType: ParticipantTypeCreature}, ParticipantTypePet, 736000, false, 0.5},
		"players keep the scale of the level":                 {Participant{Level: 160, Attack: 736000, EntityType: ParticipantTypeCharacter}, ParticipantTypePet, 1100, false, 0.5},
		"magic is weighed with the magic attack":              {Participant{Level: 160, Attack: 1, MagicAttack: 500000}, ParticipantTypeCreature, 1500000, true, 0.25},
		"no defence lets the whole blow through":              {Participant{Level: 160, Attack: 736000}, ParticipantTypeCreature, 0, false, 1},
	}
	for name, c := range cases {
		t.Run(name, func(t *testing.T) {
			if got := defenseReduction(&c.attacker, &Participant{EntityType: c.defender}, c.defense, c.isMagic); got != c.want {
				t.Fatalf("part of the blow let through = %v, want %v", got, c.want)
			}
		})
	}
}

func TestChainAndCounterUseTheirWholeChance(t *testing.T) {
	const rolls = 2000
	chains, counters := 0, 0
	sure, half := &Participant{Combo: 150, Counter: 100}, &Participant{Combo: 60, Counter: 60}
	for range rolls {
		if !CheckCombo(sure) || !CheckCounter(sure) {
			t.Fatal("a chance of 100 or more must always succeed")
		}
		if CheckCombo(half) {
			chains++
		}
		if CheckCounter(half) {
			counters++
		}
	}
	if chains < rolls/2 || chains > rolls*7/10 || counters < rolls/2 || counters > rolls*7/10 {
		t.Fatalf("60%% gave %d chains and %d counters in %d rolls", chains, counters, rolls)
	}
}
