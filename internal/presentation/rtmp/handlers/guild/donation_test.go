package guild

import (
	"math"
	"testing"
)

func TestDonationRefusesAmountsThatWouldGiveMoneyBack(t *testing.T) {
	for name, request := range map[string]map[string]interface{}{
		"negative silver": {"s": float64(-1000), "g": float64(0)},
		"negative gold":   {"s": float64(5), "g": float64(-1)},
		"negative text":   {"s": "-1000"},
		"nothing":         {"s": float64(0), "g": float64(0)},
		"not a number":    {"s": math.NaN()},
		"half a coin":     {"s": 0.5},
		"too much":        {"g": float64(1e18)},
		"no fields":       {},
	} {
		if got, err := donationOf(request); err == nil {
			t.Errorf("%s: got %+v, want an error", name, got)
		}
	}
}

func TestDonationCountsFundsAndPoints(t *testing.T) {
	got, err := donationOf(map[string]interface{}{"s": float64(800), "g": "2"})
	if err != nil {
		t.Fatalf("donationOf returned error: %v", err)
	}
	if got.guildFunds() != 4800 || got.points() != 600 {
		t.Fatalf("funds %d, points %d, want 4800 and 600", got.guildFunds(), got.points())
	}
}
