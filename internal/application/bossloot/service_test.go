// Test that boss drops are replaced as a whole when they are loaded again.
package bossloot

import (
	"context"
	"testing"

	domain "mcgame-server/internal/domain/bossloot"
)

type listRepo struct{ rows []domain.LootEntry }

func (r *listRepo) List(context.Context) ([]domain.LootEntry, error) { return r.rows, nil }

func TestLoad_ReplacesTheDropsOfTheLastLoad(t *testing.T) {
	repo := &listRepo{rows: []domain.LootEntry{{BossNID: 1}, {BossNID: 2}}}
	service := NewService(repo, nil, nil)
	if got := service.EntriesForBoss(1, "", ""); len(got) != 0 {
		t.Fatalf("before the first load: %v", got)
	}
	if err := service.Load(context.Background()); err != nil {
		t.Fatal(err)
	}
	repo.rows = repo.rows[1:]
	if err := service.Load(context.Background()); err != nil {
		t.Fatal(err)
	}
	if len(service.EntriesForBoss(1, "", "")) != 0 || len(service.EntriesForBoss(2, "", "")) != 1 {
		t.Fatal("the drops of the last load are still there")
	}
}
