// Open-sourced by BaoLT

package star

import (
	"context"
	"testing"

	domainchar "mcgame-server/internal/domain/character"

	"go.uber.org/zap"
)

func TestShardsTakeFiveMinutesEach(t *testing.T) {
	const minute = int64(60000)
	cases := []struct {
		name      string
		req       SpeedUpRequest
		stack     int
		remaining int64
		want      int
	}{
		{"chosen number", SpeedUpRequest{Quantity: 2}, 9, 60 * minute, 2},
		{"never more than needed", SpeedUpRequest{Quantity: 9}, 9, 11 * minute, 3},
		{"whole stack", SpeedUpRequest{UseAll: true}, 4, 60 * minute, 4},
		{"already done", SpeedUpRequest{Quantity: 1}, 4, 0, 0},
		{"negative number", SpeedUpRequest{Quantity: -3}, 4, 60 * minute, -3},
	}
	for _, c := range cases {
		if got := shardsToUse(c.req, c.stack, c.remaining); got != c.want {
			t.Errorf("%s: %d shards, want %d", c.name, got, c.want)
		}
	}
}

func TestBeginTakesTheChosenSilver(t *testing.T) {
	mgr := loadStarManager(t, []map[string]interface{}{
		{"id": 1, "type": 1, "level": 1, "req_level": 1, "req_money": 300, "req_seconds": 30, "req_star_level": 0},
	})
	char := &domainchar.Character{ID: 42, Level: 80, Gold: 5, Money: 400, MoneyBind: 100, SelectedMoneyType: 2}
	svc := NewService(newFakeFeatureRepo(), newFakeCharRepo(char), mgr, zap.NewNop())
	if _, err := svc.Begin(context.Background(), 42, 1); err != nil {
		t.Fatal(err)
	}
	if char.Money != 100 || char.MoneyBind != 100 || char.Gold != 5 {
		t.Fatalf("silver = %d/%d, gold = %d", char.Money, char.MoneyBind, char.Gold)
	}
}

func TestAdditionKeepsTwoDecimals(t *testing.T) {
	value := 1.0
	for i := 0; i < 20; i++ {
		value = roundAddition(value + starAdditionStep)
	}
	if value != 2 {
		t.Fatalf("twenty steps = %v, want 2", value)
	}
}
