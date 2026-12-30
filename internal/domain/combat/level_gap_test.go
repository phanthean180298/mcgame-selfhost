package combat

import (
	"math"
	"testing"

	"mcgame-server/internal/domain/skill"
)

func TestLevelGapFactor(t *testing.T) {
	const person, pet, monster = ParticipantTypeCharacter, ParticipantTypePet, ParticipantTypeCreature
	for name, c := range map[string]struct {
		from, to         ParticipantType
		fromLevel, level int
		scale, want      float64
	}{
		"player on 10 above":           {from: person, to: monster, fromLevel: 50, level: 60, want: 1},
		"player on 11 above":           {from: person, to: monster, fromLevel: 50, level: 61, want: 0.5},
		"pet on 11 above":              {from: pet, to: monster, fromLevel: 50, level: 61, want: 0.5},
		"player on far below":          {from: person, to: monster, fromLevel: 160, level: 20, want: 1},
		"monster 10 above":             {from: monster, to: person, fromLevel: 60, level: 50, want: 1},
		"monster 11 above":             {from: monster, to: person, fromLevel: 61, level: 50, want: 2},
		"monster 11 above a pet":       {from: monster, to: pet, fromLevel: 61, level: 50, want: 2},
		"monster far below":            {from: monster, to: person, fromLevel: 20, level: 160, want: 1},
		"measured boss":                {from: monster, to: person, fromLevel: 160, level: 53, scale: 4.2, want: 1},
		"player on measured boss":      {from: person, to: monster, fromLevel: 53, level: 160, want: 0.5},
		"players":                      {from: person, to: person, fromLevel: 160, level: 50, want: 1},
		"pet on player":                {from: pet, to: person, fromLevel: 50, level: 160, want: 1},
		"monster on monster, confused": {from: monster, to: monster, fromLevel: 160, level: 50, want: 1},
	} {
		attacker := &Participant{EntityType: c.from, Level: c.fromLevel, AttackScale: c.scale}
		if got := levelGapFactor(attacker, &Participant{EntityType: c.to, Level: c.level}); got != c.want {
			t.Errorf("%s: %v, want %v", name, got, c.want)
		}
	}
}

func TestLevelGapChangesTheBlowAndNotThePoison(t *testing.T) {
	const blow = 100000
	person := &Participant{EntityType: ParticipantTypeCharacter, Level: 50, Attack: blow, Hit: 100}
	monster := &Participant{EntityType: ParticipantTypeCreature, Level: 105, Attack: blow, Hit: 100}
	mean := func(from, to *Participant) float64 {
		total := 0
		for range 2000 {
			total += CalculateDamage(from, to, &skill.SkillTemplate{SkillType: skill.SkillTypePhysical, Multiplier: 1}).Damage
		}
		return float64(total) / 2000 / blow
	}
	if got := mean(person, monster); math.Abs(got-0.5) > 0.02 {
		t.Errorf("the player deals %.3f of a blow, want 0.5", got)
	}
	if got := mean(monster, person); math.Abs(got-2) > 0.04 {
		t.Errorf("the monster deals %.3f of a blow, want 2", got)
	}
	if got := beforeGapCut(50000, person, monster); got != blow {
		t.Errorf("poison counts from %d, want %d", got, blow)
	}
	if got := beforeGapCut(200000, monster, person); got != 200000 {
		t.Errorf("poison of the monster counts from %d, want 200000", got)
	}
}
