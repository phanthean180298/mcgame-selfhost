package combat

import (
	"math"
	"testing"

	"mcgame-server/internal/domain/rewardbook"
)

func TestTheCounterChanceFollowsTheTable(t *testing.T) {
	chains := currentCounterChains()
	for _, c := range []struct {
		name                 string
		kind                 ParticipantType
		chain, counter, want float64
	}{
		{"character", ParticipantTypeCharacter, 50, 40, 44},
		{"character at full counter", ParticipantTypeCharacter, 99, 130, 99},
		{"pet grows by half", ParticipantTypePet, 38, 100, 57},
		{"pet is held at the top", ParticipantTypePet, 57, 102, 75},
		{"pet above the top keeps its chain", ParticipantTypePet, 90, 100, 90},
		{"pet with little counter", ParticipantTypePet, 63, 8, 53.928},
	} {
		if got := chains.of(c.kind).chance(c.chain, c.counter); math.Abs(got-c.want) > 0.001 {
			t.Errorf("%s: %.3f, want %.3f", c.name, got, c.want)
		}
	}
}

func TestAFightKeepsTheCounterNumbersItBeganWith(t *testing.T) {
	t.Cleanup(func() { _ = counterRates.Set(nil) })
	old := NewBattle(BattleTypePVE, 1)
	if err := counterRates.Set(rewardbook.Rows(counterFields, []float64{80, 20, 100}, []float64{80, 70, 60})); err != nil {
		t.Fatal(err)
	}
	if got := old.counterChains.of(ParticipantTypePet).top; got != 75 {
		t.Errorf("running fight: top %v, want 75", got)
	}
	if got := NewBattle(BattleTypePVE, 1).counterChains.of(ParticipantTypePet).top; got != 60 {
		t.Errorf("new fight: top %v, want 60", got)
	}
}
