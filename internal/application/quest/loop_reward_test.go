package quest

import (
	"testing"

	"mcgame-server/internal/domain/character"
	"mcgame-server/internal/gamedata/predef"
)

func TestLoopBonusGrowsWithTheRound(t *testing.T) {
	for _, loopID := range []int{guildLoop, orderLoop, petLoop, practiceLoop, demonLoop} {
		if first, last := loopBonusFor(loopID, 1).exp, loopBonusFor(loopID, 10).exp; first <= 0 || last <= first {
			t.Errorf("loop %d pays %v then %v", loopID, first, last)
		}
	}
	if got := loopBonusFor(99, 3); got.exp != 0 || got.silver != 0 || got.items != nil {
		t.Errorf("an unknown loop pays %+v", got)
	}
}

func TestLongLoopFollowsItsNotes(t *testing.T) {
	exp := func(round int) float64 { return loopBonusFor(longLoop, round).exp }
	if !(exp(19) > exp(18) && exp(20) > exp(19) && exp(21) < exp(20) && exp(20) > exp(10)) {
		t.Error("the 200 rounds do not climb in tens")
	}
	for round, itemID := range longLoopItems {
		items := loopBonusFor(longLoop, round).items
		if len(items) != 1 || int(items[0].ItemID) != itemID {
			t.Errorf("round %d gives %v", round, items)
		}
	}
}

func TestPetLoopPaysOnlyThePet(t *testing.T) {
	char := &character.Character{Level: 80}
	if got := loopBonusFor(petLoop, 5).playerExp(char); got != 0 {
		t.Errorf("player gets %d", got)
	}
	if got, want := loopTotalExp(practiceLoop, 1, 80), levelShare(predef.BasicGetExp, 80, loopExpStep); got != want {
		t.Errorf("total = %d, want %d", got, want)
	}
}
