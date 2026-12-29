// The daily limits of the pet arena: fights, extra fights for gold, and the wait after a fight.
package petarena

import (
	"context"
	"errors"
	"testing"
	"time"

	domainchar "mcgame-server/internal/domain/character"
	domainpet "mcgame-server/internal/domain/pet"
	domainpetarena "mcgame-server/internal/domain/petarena"

	"go.uber.org/zap"
)

type arenaRepo struct {
	stubPetArenaRepo
	rankings map[int64]*domainpetarena.ArenaRanking
}

func (r *arenaRepo) GetOrCreateRanking(_ context.Context, id int64, season int) (*domainpetarena.ArenaRanking, error) {
	if r.rankings[id] == nil {
		r.rankings[id] = domainpetarena.NewArenaRanking(id, season)
	}
	return r.rankings[id], nil
}

func (r *arenaRepo) GetTopRankings(context.Context, int, int, int) ([]*domainpetarena.ArenaRanking, error) {
	rows := make([]*domainpetarena.ArenaRanking, 0, len(r.rankings))
	for _, ranking := range r.rankings {
		rows = append(rows, ranking)
	}
	return rows, nil
}

type petByID struct{ stubPetRepo }

func (petByID) FindByID(_ context.Context, id int64) (*domainpet.Pet, error) {
	member := &domainpet.Pet{ID: id, CharacterID: id / 10, TemplateID: int(id%10) + 1, Level: 30, GrowRate: 1.9, MaxHP: 100, CurrentHP: 100}
	if id%10 == 7 {
		member.GrowRate = 1.2
	}
	member.SetBinded(id%10 != 8)
	return member, nil
}

type wallets map[int64]*domainchar.Character

func (w wallets) FindByID(_ context.Context, id int64) (*domainchar.Character, error) {
	copied := *w[id]
	return &copied, nil
}

func (w wallets) Update(_ context.Context, char *domainchar.Character) error {
	w[char.ID] = char
	return nil
}

type stubStage struct{ home, away []domainpetarena.Member }

func (s *stubStage) PlayPets(home, away []domainpetarena.Member) (domainpetarena.Match, error) {
	s.home, s.away = home, away
	return domainpetarena.Match{Result: domainpetarena.TeamWon, Film: &domainpetarena.Film{Steps: []interface{}{"end"}}}, nil
}

func team(petID int64) map[string]interface{} {
	return map[string]interface{}{"5": map[string]interface{}{"pid": float64(petID)}}
}

func newArena(t *testing.T) (*Service, wallets, *time.Time) {
	t.Helper()
	gold := wallets{1: {ID: 1, Name: "An", Gold: 100, Level: 40}, 2: {ID: 2, Name: "Ba", Level: 74}, 3: {ID: 3, Name: "Ca", Level: 80}, 4: {ID: 4, Name: "Du", Level: 34}}
	clock := time.Date(2026, 12, 24, 10, 0, 0, 0, time.UTC)
	service := NewService(&arenaRepo{rankings: map[int64]*domainpetarena.ArenaRanking{}}, &petByID{}, zap.NewNop())
	service.SetCharacterRepository(gold)
	service.SetStage(&stubStage{})
	service.now = func() time.Time { return clock }
	for id := int64(1); id <= 2; id++ {
		if _, err := service.RegisterArenaEntry(context.Background(), id, "Doi", team(id*10)); err != nil {
			t.Fatal(err)
		}
	}
	return service, gold, &clock
}

func TestAFightCountsAndStartsTheWait(t *testing.T) {
	service, gold, clock := newArena(t)
	ctx := context.Background()
	if _, _, err := service.Fight(ctx, 1, 2); err != nil {
		t.Fatal(err)
	}
	if _, _, err := service.Fight(ctx, 1, 2); !errors.Is(err, ErrMustWait) {
		t.Fatalf("want a wait, got %v", err)
	}
	*clock = clock.Add(5 * time.Minute)
	left, paid, err := service.EndWait(ctx, 1)
	if err != nil || !paid || left != 90 || gold[1].Gold != 90 {
		t.Fatalf("five minutes must cost 10 gold: left %d paid %v err %v", left, paid, err)
	}
	if _, paid, _ := service.EndWait(ctx, 1); paid {
		t.Fatal("no wait left, nothing to pay")
	}
	if _, _, err := service.Fight(ctx, 1, 2); err != nil {
		t.Fatal(err)
	}
	if used, _, _, _ := service.FightState(ctx, 1); used != 2 {
		t.Fatalf("used %d fights, want 2", used)
	}
}

func TestTheDayHasTwentyFightsAndANewDayStartsAgain(t *testing.T) {
	service, _, clock := newArena(t)
	ctx := context.Background()
	for i := 0; i < dailyFights; i++ {
		if _, _, err := service.Fight(ctx, 1, 2); err != nil {
			t.Fatalf("fight %d: %v", i, err)
		}
		*clock = clock.Add(fightWait)
	}
	if _, _, err := service.Fight(ctx, 1, 2); !errors.Is(err, ErrNoFightsLeft) {
		t.Fatalf("want no fights left, got %v", err)
	}
	if _, err := service.RegisterArenaEntry(ctx, 1, keepTeamName, team(10)); err != nil {
		t.Fatal(err)
	}
	if _, _, err := service.Fight(ctx, 1, 2); !errors.Is(err, ErrNoFightsLeft) {
		t.Fatalf("a changed team must not renew the fights, got %v", err)
	}
	if entry, _ := service.entryToday(ctx, 1); entry.TeamName != "Doi" {
		t.Fatalf("the team name changed to %q", entry.TeamName)
	}
	*clock = clock.Add(24 * time.Hour)
	if _, _, err := service.Fight(ctx, 1, 2); err != nil {
		t.Fatal(err)
	}
}

func TestExtraFightsCostMoreEachTime(t *testing.T) {
	service, gold, _ := newArena(t)
	ctx := context.Background()
	gold[1].Gold = 280
	for want := dailyFights + 1; want <= mostDailyFights; want++ {
		if most, _, err := service.BuyFight(ctx, 1); err != nil || most != want {
			t.Fatalf("most %d err %v, want %d", most, err, want)
		}
	}
	if gold[1].Gold != 5 {
		t.Fatalf("ten fights must cost 275, %d gold left", gold[1].Gold)
	}
	if _, _, err := service.BuyFight(ctx, 1); !errors.Is(err, ErrMostFights) {
		t.Fatalf("want the daily top, got %v", err)
	}
	if _, _, err := service.BuyFight(ctx, 2); !errors.Is(err, ErrArenaGold) {
		t.Fatalf("want a gold refusal, got %v", err)
	}
}

func TestOnlyEnteredOpponentsCanBeFought(t *testing.T) {
	service, _, _ := newArena(t)
	for _, opponent := range []int64{1, 3} {
		if _, _, err := service.Fight(context.Background(), 1, opponent); !errors.Is(err, ErrNoOpponent) {
			t.Fatalf("opponent %d: %v", opponent, err)
		}
	}
	if _, _, err := service.Fight(context.Background(), 3, 1); !errors.Is(err, ErrNotEntered) {
		t.Fatalf("want not entered, got %v", err)
	}
}
