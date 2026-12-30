package item

import (
	"testing"

	"mcgame-server/internal/domain/rewardbook"
)

func edit(t *testing.T, key string, rows ...rewardbook.Row) error {
	t.Helper()
	t.Cleanup(func() { _ = rewardbook.Apply(nil) })
	return rewardbook.Apply(map[string][]rewardbook.Row{key: rows})
}

func TestCraftAndComposeRatesFollowThePageWithoutARestart(t *testing.T) {
	want := map[int]craftPreviewRates{2: {100, 0, 0, 0}, 3: {0, 100, 0, 0}, 4: {0, 0, 100, 0}, 5: {0, 0, 95, 5}, 6: {0, 0, 0, 100}}
	for level, rates := range want {
		if got, ok := craftPreviewRatesForMaterialLevel(level); !ok || got != rates {
			t.Errorf("level %d starts with %v", level, got)
		}
	}
	for _, level := range []int{1, 7} {
		if _, ok := craftPreviewRatesForMaterialLevel(level); ok {
			t.Errorf("level %d makes nothing", level)
		}
	}
	if composeRate(5) != 100 || composeRate(2) != 40 || composePurpleRate(5) != 30 {
		t.Fatal("the starting rates of mixing are not those of the game")
	}

	row := func(green, blue, purple, orange float64) rewardbook.Row {
		return rewardbook.Row{"green": green, "blue": blue, "purple": purple, "orange": orange}
	}
	rows := []rewardbook.Row{row(100, 0, 0, 0), row(0, 100, 0, 0), row(0, 0, 100, 0), row(0, 0, 80, 20), row(0, 0, 0, 100)}
	if err := edit(t, "rate_craft", rows...); err != nil {
		t.Fatal(err)
	}
	if got, _ := craftPreviewRatesForMaterialLevel(5); got != (craftPreviewRates{0, 0, 80, 20}) {
		t.Fatalf("level 5 = %v", got)
	}
	short := append([]rewardbook.Row{}, rows...)
	short[3] = row(0, 0, 80, 10)
	if err := edit(t, "rate_craft", short...); err == nil {
		t.Fatal("chances that do not make 100 must be refused")
	}
	if got, _ := craftPreviewRatesForMaterialLevel(5); got[3] != 20 {
		t.Fatalf("level 5 = %v after a refused edit", got)
	}
	if err := edit(t, "rate_compose", rewardbook.Row{"rate": 30}, rewardbook.Row{"rate": 8}); err != nil || composeRate(3) != 90 || composeRate(5) != 100 || composePurpleRate(2) != 16 {
		t.Fatalf("mixing: %v", err)
	}
}
