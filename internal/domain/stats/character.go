// Stats of a player character from points and class talent.
// Read from the character windows Phan named as the standard on 29 December 2026: a hunter of level 87 and a knight of
// level 53 without gear, points added one attribute at a time. Phan approved the table the same day.
//
// Every stat grows with points x talent / 1000, but hit grows with the bare points. Agility gives no defence and no critical.
// Strength and agility that come from gear and other bonuses (GearStrength, GearAgility, already inside Strength and Agility)
// count for all stats but hit and dodge: the window of a knight with 951 agility shows 77 dodge and 178 hit.
//
// The start values (20 HP, 5 MP, 100 hit, 100 speed) stay as they were; the windows do not settle them.
// Pets, monsters and bosses keep BuildBaseStats.
//
// The small roundingSlack keeps a whole number such as 0.14 x 50 from falling to the one below.

package stats

const (
	characterSeedHP    = 20
	characterSeedMP    = 5
	characterSeedHit   = 100
	characterSeedSpeed = 100

	characterHPFromStamina         = 10.0
	characterDefenseFromStamina    = 4.0
	characterAttackFromStrength    = 3.0
	characterAttackFromAgility     = 2.0
	characterSpeedFromAgility      = 1.0
	characterDodgeFromAgility      = 0.11
	characterHitFromStrength       = 0.14
	characterHitFromAgility        = 0.09
	characterMPFromInt             = 1.5
	characterMPFromEnergy          = 4.0
	characterMagicAttackFromInt    = 3.75
	characterMagicAttackFromEnergy = 1.0
	characterMagicDefFromInt       = 3.0
	characterMagicDefFromEnergy    = 4.0

	talentUnit    = 1000.0
	roundingSlack = 1e-9
)

type CharacterProfile struct {
	Strength, Agility, Stamina, Intelligence, Energy                float64
	AptStrength, AptAgility, AptStamina, AptIntelligence, AptEnergy float64
	GearStrength, GearAgility                                       float64
}

func BuildCharacterStats(p CharacterProfile) Result {
	strength := p.Strength * p.AptStrength / talentUnit
	agility := p.Agility * p.AptAgility / talentUnit
	stamina := p.Stamina * p.AptStamina / talentUnit
	intelligence := p.Intelligence * p.AptIntelligence / talentUnit
	energy := p.Energy * p.AptEnergy / talentUnit

	ownStrength := p.Strength - p.GearStrength
	ownAgility := p.Agility - p.GearAgility

	return Result{
		MaxHP:        characterSeedHP + whole(stamina*characterHPFromStamina),
		MaxMP:        characterSeedMP + whole(intelligence*characterMPFromInt+energy*characterMPFromEnergy),
		MaxSP:        FixedMaxSP,
		Attack:       whole(strength*characterAttackFromStrength + agility*characterAttackFromAgility),
		Defense:      whole(stamina * characterDefenseFromStamina),
		MagicAttack:  whole(intelligence*characterMagicAttackFromInt + energy*characterMagicAttackFromEnergy),
		MagicDefense: whole(intelligence*characterMagicDefFromInt + energy*characterMagicDefFromEnergy),
		Hit:          characterSeedHit + whole(ownStrength*characterHitFromStrength+ownAgility*characterHitFromAgility),
		Dodge:        whole(ownAgility * p.AptAgility / talentUnit * characterDodgeFromAgility),
		Speed:        characterSeedSpeed + whole(agility*characterSpeedFromAgility),
	}
}

func whole(value float64) int {
	return int(value + roundingSlack)
}
