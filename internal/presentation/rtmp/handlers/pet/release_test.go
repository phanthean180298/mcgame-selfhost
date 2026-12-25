// A valuable pet is only deleted with the protection password, and following touches only the owner's pets.
package pet

import (
	"context"
	"testing"

	apppet "mcgame-server/internal/application/pet"
	domainpet "mcgame-server/internal/domain/pet"
	"mcgame-server/internal/infrastructure/rtmp"

	"go.uber.org/zap"
)

func releaseSetup(pets ...*domainpet.Pet) (*Handler, *managementTestPetRepo, *rtmp.RPCContext) {
	repo := &managementTestPetRepo{pets: map[int64]*domainpet.Pet{}}
	for _, p := range pets {
		p.Property = map[string]interface{}{}
		repo.pets[p.ID] = p
	}
	handler := NewHandler(apppet.NewService(repo, zap.NewNop()), nil, zap.NewNop())
	conn := rtmp.NewConnection(1, &managementTestNetConn{}, nil, zap.NewNop())
	return handler, repo, &rtmp.RPCContext{Context: context.Background(), CharacterID: "77", Connection: conn}
}

func TestDelPetByClient_PasswordFollowsGrowth(t *testing.T) {
	for _, tc := range []struct {
		name   string
		growth float64
		gone   bool
	}{{"common pet", 1.3, true}, {"valuable pet", 1.31, false}} {
		t.Run(tc.name, func(t *testing.T) {
			handler, repo, ctx := releaseSetup(&domainpet.Pet{ID: 5, CharacterID: 77, GrowRate: tc.growth})
			_, err := handler.DelPetByClient(ctx, []interface{}{float64(5)})
			if gone := repo.pets[5] == nil; gone != tc.gone || (err == nil) != tc.gone {
				t.Fatalf("gone = %v, err = %v, want gone = %v", gone, err, tc.gone)
			}
		})
	}
}

func TestStartPetFollow_LeavesOtherOwnersPetsAlone(t *testing.T) {
	handler, repo, ctx := releaseSetup(
		&domainpet.Pet{ID: 5, CharacterID: 77},
		&domainpet.Pet{ID: 6, CharacterID: 77, IsFollowing: true},
		&domainpet.Pet{ID: 9, CharacterID: 88, IsFollowing: true},
	)
	if _, err := handler.StartPetFollow(ctx, []interface{}{float64(5), float64(9)}); err != nil {
		t.Fatal(err)
	}
	if !repo.pets[5].IsFollowing || repo.pets[6].IsFollowing || !repo.pets[9].IsFollowing {
		t.Fatalf("following: 5=%v 6=%v 9=%v", repo.pets[5].IsFollowing, repo.pets[6].IsFollowing, repo.pets[9].IsFollowing)
	}
}
