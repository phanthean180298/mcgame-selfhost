// Tests for the feature switches set in the dashboard.
package main

import (
	"errors"
	"testing"

	"mcgame-server/internal/infrastructure/config/store"
	pkgerrors "mcgame-server/pkg/errors"
)

func TestFeatureGate(t *testing.T) {
	gate := featureGate(func(name string) bool { return name != "pk" }, gatedMethods)
	if gate("pkInvite") == nil {
		t.Fatal("pkInvite must be refused while PK is off")
	}
	if gate("marriageRequest") != nil || gate("say") != nil {
		t.Fatal("other methods must pass")
	}
}

func TestTradingBetweenPlayersIsOffUnlessSwitchedOn(t *testing.T) {
	gate := featureGate((&store.Store{}).FeatureEnabled, gatedMethods)
	for _, method := range []string{"newTrade", "tradeAddItem", "tradeLock", "tradeConfirm", "tradeSetMoney", "auctionSearch", "closeAuction"} {
		if err := gate(method); !errors.Is(err, pkgerrors.ErrMethodNotFound) {
			t.Errorf("%s: %v", method, err)
		}
	}
	if err := gate("marriageRequest"); err != nil {
		t.Errorf("marriage has no row and must stay on: %v", err)
	}
}
