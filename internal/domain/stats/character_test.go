// The rises between the character windows of the standard. Percent bonuses of those characters are divided out:
// the knight has 13 on attack, 6 on defence, magic and magic defence, 5 on speed; the hunter has 17 on attack, magic, MP and
// magic defence, 27 on speed.

package stats_test

import (
	"math"
	"testing"

	"mcgame-server/internal/domain/stats"
)

func knight(strength, stamina, agility, intelligence, energy float64) stats.CharacterProfile {
	return stats.CharacterProfile{
		Strength: strength, Stamina: stamina, Agility: agility, Intelligence: intelligence, Energy: energy,
		AptStrength: 2500, AptStamina: 2200, AptAgility: 2200, AptIntelligence: 1500, AptEnergy: 1600,
	}
}

func hunter(strength, stamina, agility, intelligence, energy float64) stats.CharacterProfile {
	return stats.CharacterProfile{
		Strength: strength, Stamina: stamina, Agility: agility, Intelligence: intelligence, Energy: energy,
		AptStrength: 2000, AptStamina: 2000, AptAgility: 2000, AptIntelligence: 2000, AptEnergy: 2000,
	}
}

func rise(t *testing.T, name string, from, to int, bonus, want, slack float64) {
	t.Helper()
	if got := float64(to-from) * bonus; math.Abs(got-want) > slack {
		t.Errorf("%s rises by %.1f, the window shows %.0f", name, got, want)
	}
}

func TestBuildCharacterStats_KnightRisesAsInTheWindows(t *testing.T) {
	naked := stats.BuildCharacterStats(knight(64, 62, 64, 60, 60))
	str := stats.BuildCharacterStats(knight(114, 62, 64, 60, 60))
	sta := stats.BuildCharacterStats(knight(114, 112, 64, 60, 60))
	agi := stats.BuildCharacterStats(knight(114, 112, 114, 60, 60))
	wit := stats.BuildCharacterStats(knight(114, 112, 114, 110, 60))
	spi := stats.BuildCharacterStats(knight(114, 112, 114, 110, 110))

	rise(t, "attack of strength", naked.Attack, str.Attack, 1.13, 5125-4701, 2)
	rise(t, "hp of stamina", str.MaxHP, sta.MaxHP, 1, 13984-12884, 0)
	rise(t, "defence of stamina", str.Defense, sta.Defense, 1.06, 1870-1404, 2)
	rise(t, "attack of agility", sta.Attack, agi.Attack, 1.13, 5374-5125, 2)
	rise(t, "defence of agility", sta.Defense, agi.Defense, 1, 0, 0)
	rise(t, "speed of agility", sta.Speed, agi.Speed, 1.05, 328-212, 2)
	rise(t, "mp of intelligence", agi.MaxMP, wit.MaxMP, 1, 631-519, 1)
	rise(t, "magic of intelligence", agi.MagicAttack, wit.MagicAttack, 1.06, 4329-4031, 2)
	rise(t, "magic defence of intelligence", agi.MagicDefense, wit.MagicDefense, 1.06, 1758-1520, 2)
	rise(t, "mp of energy", wit.MaxMP, spi.MaxMP, 1, 951-631, 1)
	rise(t, "magic of energy", wit.MagicAttack, spi.MagicAttack, 1.06, 4413-4329, 2)
	rise(t, "magic defence of energy", wit.MagicDefense, spi.MagicDefense, 1.06, 2097-1758, 2)

	if naked.Dodge != 15 || agi.Dodge != 27 {
		t.Errorf("dodge %d and %d, the windows show 15 and 27", naked.Dodge, agi.Dodge)
	}
	if naked.Hit != 114 || agi.Hit != 126 {
		t.Errorf("hit %d and %d, the windows show 114 and 126", naked.Hit, agi.Hit)
	}
	if spi.Critical != 0 {
		t.Errorf("critical %d, the windows show 0", spi.Critical)
	}
}

func TestBuildCharacterStats_HunterRisesAsInTheWindows(t *testing.T) {
	naked := stats.BuildCharacterStats(hunter(97, 97, 96, 96, 94))
	str := stats.BuildCharacterStats(hunter(197, 97, 96, 96, 94))
	sta := stats.BuildCharacterStats(hunter(197, 197, 96, 96, 94))
	agi := stats.BuildCharacterStats(hunter(197, 197, 196, 96, 94))
	spi := stats.BuildCharacterStats(hunter(197, 197, 196, 96, 194))
	wit := stats.BuildCharacterStats(hunter(197, 197, 196, 126, 194))

	rise(t, "attack of strength", naked.Attack, str.Attack, 1.17, 6943-6241, 2)
	rise(t, "hp of stamina", str.MaxHP, sta.MaxHP, 1, 2000, 0)
	rise(t, "defence of stamina", str.Defense, sta.Defense, 1, 800, 0)
	rise(t, "attack of agility", sta.Attack, agi.Attack, 1.17, 7411-6943, 2)
	rise(t, "speed of agility", sta.Speed, agi.Speed, 1.27, 1087-833, 2)
	rise(t, "dodge of agility", sta.Dodge, agi.Dodge, 1, 54-32, 1)
	rise(t, "mp of energy", agi.MaxMP, spi.MaxMP, 1.17, 2207-1271, 2)
	rise(t, "magic of energy", agi.MagicAttack, spi.MagicAttack, 1.17, 6301-6067, 2)
	rise(t, "magic of intelligence", spi.MagicAttack, wit.MagicAttack, 1.17, 6564-6301, 2)
	rise(t, "magic defence of intelligence", spi.MagicDefense, wit.MagicDefense, 1.17, 9322-9111, 2)

	if naked.Hit != 122 || str.Hit != 136 || agi.Hit != 145 {
		t.Errorf("hit %d, %d, %d, the windows show 122, 136, 145", naked.Hit, str.Hit, agi.Hit)
	}
}

func TestBuildCharacterStats_GearPointsLeaveHitAndDodge(t *testing.T) {
	own := stats.BuildCharacterStats(knight(61, 59, 306, 57, 57))
	geared := knight(61+555, 59, 306+645, 57, 57)
	geared.GearStrength, geared.GearAgility = 555, 645
	got := stats.BuildCharacterStats(geared)

	if got.Hit != own.Hit || got.Dodge != own.Dodge {
		t.Errorf("gear moved hit %d to %d, dodge %d to %d", own.Hit, got.Hit, own.Dodge, got.Dodge)
	}
	if got.Attack <= own.Attack || got.Speed <= own.Speed {
		t.Errorf("gear points must still raise attack and speed")
	}
}
