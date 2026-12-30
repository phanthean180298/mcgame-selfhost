package combat

import (
	"slices"
	"strconv"
	"testing"
)

func teamOfFive(half int, fallen ...int) (*Battle, *Participant) {
	battle := NewBattle(BattleTypePVP, 20)
	side, other := SideEnemy, SidePlayer
	if half == 1 {
		side, other = other, side
	}
	for column := range BattleGridWidth {
		for row, kind := range []ParticipantType{ParticipantTypeCharacter, ParticipantTypePet} {
			place := half*placesOfSide + row*BattleGridWidth + column
			p := NewParticipant(strconv.Itoa(place), "", side, false)
			p.EntityType, p.Position, p.IsAlive = kind, place, !slices.Contains(fallen, place)
			battle.AddParticipant(p)
		}
	}
	caster := NewParticipant("caster", "", other, true)
	caster.EntityType, caster.Position = ParticipantTypeCreature, (1-half)*placesOfSide
	battle.AddParticipant(caster)
	return battle, caster
}

func placesHit(battle *Battle, caster *Participant, chosen string, size int) []int {
	places := []int{}
	for _, target := range NewTargetResolver(battle).ResolveTargets(caster, chosen, TargetEnemy, AreaRandom, size) {
		places = append(places, target.Position)
	}
	return places
}

func TestRandomTargetsTakeATeamColumnByColumn(t *testing.T) {
	for name, c := range map[string]struct {
		half, size int
		chosen     string
		fallen     []int
		want       []int
	}{
		"our team":           {1, 5, "14", nil, []int{10, 15, 11, 16, 14}},
		"their team":         {0, 5, "8", nil, []int{0, 5, 1, 6, 8}},
		"chosen in column 1": {1, 3, "15", nil, []int{10, 11, 15}},
		"a fallen pet":       {1, 5, "14", []int{15}, []int{10, 11, 16, 12, 14}},
	} {
		t.Run(name, func(t *testing.T) {
			battle, caster := teamOfFive(c.half, c.fallen...)
			if got := placesHit(battle, caster, c.chosen, c.size); !slices.Equal(got, c.want) {
				t.Fatalf("places %v, want %v", got, c.want)
			}
		})
	}
}

func TestRandomRankStaysWithThePlaceAfterASwap(t *testing.T) {
	battle, caster := teamOfFive(1)
	battle.swapPlaces(battle.GetParticipant("11"), battle.GetParticipant("16"))
	targets := NewTargetResolver(battle).ResolveTargets(caster, "14", TargetEnemy, AreaRandom, 4)
	if targets[2].ID != "16" || targets[2].Position != 11 {
		t.Fatalf("third is %s at %d, want the pet on the first place of its character", targets[2].ID, targets[2].Position)
	}
}
