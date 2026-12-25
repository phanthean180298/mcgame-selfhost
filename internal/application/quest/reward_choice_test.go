package quest

import (
	"testing"

	"mcgame-server/internal/gamedata/models"
)

func TestOnlyTheChosenRewardIsGiven(t *testing.T) {
	awards := []models.QuestAwardTemplate{
		{ItemID: roomPotion, Num: 1, Type: 29},
		{ItemID: roomFeather, Num: 1, Type: 29},
	}
	cases := map[string]struct {
		open bool
		room roomCase
	}{
		"the second one":                {open: true, room: roomCase{at: 2, chosen: 2, freeSlots: 1, gives: []int{roomFeather}}},
		"nothing chosen":                {open: true, room: roomCase{at: 2, chosen: noAwardChosen, freeSlots: 2, want: ErrNoRewardChosen}},
		"a reward of another quest":     {open: true, room: roomCase{at: 2, chosen: 99, freeSlots: 2, want: ErrNoRewardChosen}},
		"a quest that gives everything": {open: true, room: roomCase{at: 1, chosen: noAwardChosen, freeSlots: 2, gives: []int{roomPotion, roomFeather}}},
		"before the client can choose":  {room: roomCase{at: 2, chosen: noAwardChosen, freeSlots: 2, gives: []int{roomPotion, roomFeather}}},
	}
	for name, test := range cases {
		t.Run(name, func(t *testing.T) {
			before := rewardChoiceOpen
			rewardChoiceOpen = test.open
			t.Cleanup(func() { rewardChoiceOpen = before })
			test.room.awards = awards
			checkRoom(t, test.room)
		})
	}
}
