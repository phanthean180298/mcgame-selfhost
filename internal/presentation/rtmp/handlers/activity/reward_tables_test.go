package activity

import (
	"testing"

	"mcgame-server/internal/domain/rewardbook"
)

func TestOnlineGiftsFollowTheTable(t *testing.T) {
	t.Cleanup(func() { _ = onlineGifts.Set(nil) })
	if gift, ok := onlineGiftAt(4); !ok || gift != (OnlineRewardConfig{Duration: 3600, ItemID: 2003, Quantity: 1, IsBound: true}) {
		t.Fatal(gift, ok)
	}
	if err := onlineGifts.Set([]rewardbook.Row{{"seconds": 10, "item": 7, "count": 2}}); err != nil {
		t.Fatal(err)
	}
	if gift, ok := onlineGiftAt(0); !ok || gift.ItemID != 7 || gift.Duration != 10 {
		t.Fatal(gift, ok)
	}
	if _, ok := onlineGiftAt(1); ok {
		t.Fatal("a step that is not in the table was given")
	}
}
