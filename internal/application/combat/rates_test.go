package combat

import (
	"testing"

	domaincombat "mcgame-server/internal/domain/combat"
	"mcgame-server/internal/domain/rewardbook"
)

func edit(t *testing.T, key string, rows ...rewardbook.Row) error {
	t.Helper()
	t.Cleanup(func() { _ = rewardbook.Apply(nil) })
	return rewardbook.Apply(map[string][]rewardbook.Row{key: rows})
}

func TestCatchAndQuestRatesFollowThePageWithoutARestart(t *testing.T) {
	best := func() int { return helpedCatchRate(100, domaincombat.CatchHelp{}) }
	if best() != 95 || sureCatchRate() != 100 || questItemDropTimes() != 5 {
		t.Fatal("the starting rates are not those of the game")
	}
	if err := edit(t, "rate_catch", rewardbook.Row{"rate": 60}, rewardbook.Row{"rate": 90}); err != nil || best() != 60 || sureCatchRate() != 90 {
		t.Fatalf("catching: %v", err)
	}
	if err := edit(t, "rate_catch", rewardbook.Row{"rate": 0}, rewardbook.Row{"rate": 90}); err == nil || best() != 60 {
		t.Fatal("a highest rate below the lowest must be refused")
	}
	if err := edit(t, "rate_quest_drop", rewardbook.Row{"rate": 8}); err != nil || questItemDropTimes() != 8 {
		t.Fatalf("quest drops: %v", err)
	}
}
