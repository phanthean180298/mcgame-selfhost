// The arena of ordinary pets: who may enter, and that its teams, limits and points stay apart from the pet arena.
package petarena

import (
	"context"
	"errors"
	"testing"
	"time"

	domainpet "mcgame-server/internal/domain/pet"
	domainpetarena "mcgame-server/internal/domain/petarena"

	"go.uber.org/zap"
)

const divineKind = 3

type ownedPets struct{ petByID }

func (p ownedPets) FindByCharacterID(ctx context.Context, id int64) ([]*domainpet.Pet, error) {
	pets := make([]*domainpet.Pet, 0, 3)
	for number := id * 10; number < id*10+3; number++ {
		member, err := p.FindByID(ctx, number)
		if err != nil {
			return nil, err
		}
		pets = append(pets, member)
	}
	return pets, nil
}

type seasonRepo struct {
	stubPetArenaRepo
	rankings map[[2]int64]*domainpetarena.ArenaRanking
}

func (r *seasonRepo) GetOrCreateRanking(_ context.Context, id int64, season int) (*domainpetarena.ArenaRanking, error) {
	key := [2]int64{id, int64(season)}
	if r.rankings[key] == nil {
		r.rankings[key] = domainpetarena.NewArenaRanking(id, season)
	}
	return r.rankings[key], nil
}

func (r *seasonRepo) GetTopRankings(_ context.Context, season, _, _ int) ([]*domainpetarena.ArenaRanking, error) {
	rows := []*domainpetarena.ArenaRanking{}
	for key, ranking := range r.rankings {
		if key[1] == int64(season) {
			rows = append(rows, ranking)
		}
	}
	return rows, nil
}

func bothArenas(t *testing.T) (normal, wild *Service, chars wallets, clock *time.Time) {
	t.Helper()
	chars = wallets{1: {ID: 1, Name: "An", Level: 40}, 2: {ID: 2, Name: "Ba", Level: 40}}
	now := time.Date(2026, 12, 24, 10, 0, 0, 0, time.UTC)
	repo := &seasonRepo{rankings: map[[2]int64]*domainpetarena.ArenaRanking{}}
	normal = NewService(repo, &ownedPets{}, zap.NewNop())
	wild = NewWildService(repo, &ownedPets{}, func(kind int) bool { return kind != divineKind }, zap.NewNop())
	for _, service := range []*Service{normal, wild} {
		service.SetCharacterRepository(chars)
		service.SetStage(&stubStage{})
		service.now = func() time.Time { return now }
	}
	return normal, wild, chars, &now
}

func TestOnlyOrdinaryPetsEnterTheWildArena(t *testing.T) {
	normal, wild, _, _ := bothArenas(t)
	ctx := context.Background()
	withDivine := places(10, 12)
	if _, err := wild.RegisterArenaEntry(ctx, 1, "Doi", withDivine); !errors.Is(err, ErrNotWild) {
		t.Fatalf("a divine pet entered: %v", err)
	}
	if _, err := normal.RegisterArenaEntry(ctx, 1, "Doi", withDivine); err != nil {
		t.Fatalf("the pet arena takes every kind: %v", err)
	}
	owner, _ := wild.owner(ctx, 1)
	if team, err := wild.arenaTeam(ctx, owner, withDivine); err != nil || len(team) != 1 || team[0].Pet.ID != 10 {
		t.Fatalf("a team saved before still brings its divine pet: %d pets (%v)", len(team), err)
	}
	if ids, err := wild.AllowedPets(ctx, 1); err != nil || len(ids) != 2 || ids[0] != 10 || ids[1] != 11 {
		t.Fatalf("pets that may enter: %v (%v)", ids, err)
	}
}

func TestTheTwoArenasKeepTheirOwnTeamsLimitsAndPoints(t *testing.T) {
	normal, wild, chars, clock := bothArenas(t)
	ctx := context.Background()
	for id := int64(1); id <= 2; id++ {
		if _, err := wild.RegisterArenaEntry(ctx, id, "Doi", team(id*10)); err != nil {
			t.Fatal(err)
		}
	}
	if _, _, err := normal.Fight(ctx, 1, 2); !errors.Is(err, ErrNotEntered) {
		t.Fatalf("an entry counted in the other arena: %v", err)
	}
	for id := int64(1); id <= 2; id++ {
		if _, err := normal.RegisterArenaEntry(ctx, id, "Doi", team(id*10)); err != nil {
			t.Fatal(err)
		}
	}
	if _, _, err := wild.Fight(ctx, 1, 2); err != nil {
		t.Fatal(err)
	}
	if used, wait, _, err := normal.FightState(ctx, 1); err != nil || used != 0 || wait != 0 {
		t.Fatalf("a fight counted in the other arena: %d used, wait %d (%v)", used, wait, err)
	}
	*clock = clock.Add(7 * 24 * time.Hour)
	award, total, err := wild.ClaimWeekAward(ctx, 1)
	if want := wild.weeklyAward(0, 0); err != nil || award != want || total != want || chars[1].WildArenaPoint != want || chars[1].PetArenaPoint != 0 {
		t.Fatalf("paid %d of %d, %d in the pet arena (%v), want %d", award, total, chars[1].PetArenaPoint, err, want)
	}
}
