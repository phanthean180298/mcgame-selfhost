// Checks that a point purchase reports the balance under the client key of that point currency.
package shop

import (
	"testing"

	"mcgame-server/internal/domain/character"
)

func TestRecordPoints_ReportsTheBalanceLeft(t *testing.T) {
	char := &character.Character{ArenaPoints: 70, Money: 5}
	accessor, ok := character.LookupGameKVAccessor(character.CurrencyArenaPoint)
	if !ok {
		t.Fatal("arena points have no accessor")
	}
	res := &BuyResult{}
	res.recordPoints(char, character.CurrencyArenaPoint)
	if got := res.PointBalances[accessor.Descriptor.ClientKey]; got != 70 {
		t.Fatalf("balance = %d, want 70", got)
	}
	if _, wrong := res.PointBalances["money"]; wrong || res.CurrencyLabel != accessor.Descriptor.Label {
		t.Fatalf("unexpected result: %+v", res)
	}
}

func TestRecordPoints_IgnoresAnUnknownCurrency(t *testing.T) {
	res := &BuyResult{}
	res.recordPoints(&character.Character{}, -1)
	if res.PointBalances != nil || res.CurrencyLabel != "" {
		t.Fatalf("unexpected result: %+v", res)
	}
}
