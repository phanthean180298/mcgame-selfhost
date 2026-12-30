// Teams by level group, ranks inside a group and the weekly award of the pet arena.
package petarena

import (
	"context"
	"errors"
	"testing"
	"time"

	domainpetarena "mcgame-server/internal/domain/petarena"
)

func places(petIDs ...int64) map[string]interface{} {
	conf := map[string]interface{}{}
	for i, id := range petIDs {
		conf[string(rune('5'+i))] = map[string]interface{}{"pid": float64(id)}
	}
	return conf
}

func TestWeeklyAwardFollowsThePanel(t *testing.T) {
	service, _, _ := newArena(t)
	for _, one := range []struct{ group, rank, want int }{
		{0, 199, 40}, {0, 100, 284}, {0, 0, 2058}, {1, 199, 60}, {5, 199, 140}, {0, 200, 0}, {0, noRank, 0}, {noGroup, 0, 0},
	} {
		if got := service.weeklyAward(one.group, one.rank); got != one.want {
			t.Errorf("group %d rank %d: %d points, want %d", one.group, one.rank, got, one.want)
		}
	}
}

func TestLevelGroups(t *testing.T) {
	for level, want := range map[int]int{34: noGroup, 35: 0, 74: 0, 75: 1, 95: 2, 115: 3, 135: 4, 155: 5, 180: 5} {
		if got := levelGroup(level); got != want {
			t.Errorf("level %d in group %d, want %d", level, got, want)
		}
	}
}

func TestATeamMustFitItsGroup(t *testing.T) {
	service, _, _ := newArena(t)
	ctx := context.Background()
	for _, one := range []struct {
		name string
		id   int64
		conf map[string]interface{}
		want error
	}{
		{"too low", 4, places(40), ErrArenaLevel},
		{"no pet", 1, places(), ErrNoDuelPet},
		{"someone else's pet", 1, places(20), ErrArenaPet},
		{"same kind twice", 1, places(10, 10), ErrArenaPet},
		{"not bound", 1, places(10, 18), ErrArenaPet},
		{"no purple", 1, places(17), ErrNoPurple},
		{"two pets", 1, places(10, 17), nil},
	} {
		if _, err := service.RegisterArenaEntry(ctx, one.id, "Doi", one.conf); !errors.Is(err, one.want) {
			t.Errorf("%s: got %v, want %v", one.name, err, one.want)
		}
	}
	owner, _ := service.owner(ctx, 1)
	if team, err := service.arenaTeam(ctx, owner, places(10, 11, 12)); err != nil || len(team) != 2 {
		t.Fatalf("level 40 fights with %d pets (%v), want 2", len(team), err)
	}
}

func TestOnlyTheSameGroupMeets(t *testing.T) {
	service, _, _ := newArena(t)
	ctx := context.Background()
	if _, err := service.RegisterArenaEntry(ctx, 3, "Ba", places(30)); err != nil {
		t.Fatal(err)
	}
	if _, _, err := service.Fight(ctx, 1, 3); !errors.Is(err, ErrNoOpponent) {
		t.Fatalf("another group was fought: %v", err)
	}
	if rows, err := service.GetEnemies(ctx, 1); err != nil || len(rows) != 2 {
		t.Fatalf("%d rows (%v), want the two of the group", len(rows), err)
	}
}

func TestTheWeekAwardIsPaidOnce(t *testing.T) {
	service, chars, clock := newArena(t)
	ctx := context.Background()
	if _, _, err := service.ClaimWeekAward(ctx, 1); !errors.Is(err, ErrNoAward) {
		t.Fatalf("the first week has no award, got %v", err)
	}
	repo := service.arenaRepo.(*arenaRepo)
	repo.rankings[2] = &domainpetarena.ArenaRanking{CharacterID: 2, Rating: 2000, MaxWinStreak: 4}
	*clock = clock.Add(7 * 24 * time.Hour)
	award, total, err := service.ClaimWeekAward(ctx, 1)
	if want := service.weeklyAward(0, 1); err != nil || award != want || total != want || chars[1].PetArenaPoint != want {
		t.Fatalf("second place got %d of %d (%v), want %d", award, total, err, want)
	}
	if _, _, err := service.ClaimWeekAward(ctx, 1); !errors.Is(err, ErrAwardPaid) {
		t.Fatalf("paid twice: %v", err)
	}
	service.week = ""
	if _, _, err := service.ClaimWeekAward(ctx, 1); !errors.Is(err, ErrAwardPaid) {
		t.Fatalf("paid again after a restart: %v", err)
	}
	if repo.rankings[2].MaxWinStreak != 0 {
		t.Fatal("the weekly streak was kept")
	}
	groups, err := service.LastWeekRanks(ctx)
	if err != nil || len(groups) != 6 || len(groups[0].([]interface{})) != 2 {
		t.Fatalf("last week's ranks: %v (%v)", groups, err)
	}
	*clock = clock.Add(7 * 24 * time.Hour)
	if _, _, err := service.ClaimWeekAward(ctx, 1); err != nil {
		t.Fatalf("the next week pays again: %v", err)
	}
}
