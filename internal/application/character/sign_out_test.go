package character

import (
	"context"
	"testing"
	"time"

	domainchar "mcgame-server/internal/domain/character"

	"go.uber.org/zap"
)

type oneCharacterRepo struct {
	domainchar.Repository
	char *domainchar.Character
}

func (r *oneCharacterRepo) FindByID(context.Context, int64) (*domainchar.Character, error) {
	return r.char, nil
}

func (r *oneCharacterRepo) Update(_ context.Context, char *domainchar.Character) error {
	r.char = char
	return nil
}

func TestTimeInTheGameIsNotTimeAway(t *testing.T) {
	repo := &oneCharacterRepo{char: &domainchar.Character{ID: 7, LastActive: time.Now().Add(-5 * time.Hour)}}
	if err := NewService(repo, zap.NewNop()).SignOut(context.Background(), 7, 2*time.Hour); err != nil {
		t.Fatal(err)
	}
	if away := time.Since(repo.char.LastActive).Round(time.Minute); away != 2*time.Hour {
		t.Fatalf("away %v, want the two hours not exchanged", away)
	}
}
