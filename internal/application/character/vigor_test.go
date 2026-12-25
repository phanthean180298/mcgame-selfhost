// The refill happens once per Vietnam day and leaves vigor alone on later logins.
package character

import (
	"context"
	"testing"
	"time"

	"go.uber.org/zap"

	"mcgame-server/internal/domain/character"
)

type stubVigorRefiller struct{ last string }

func (s *stubVigorRefiller) RefillVigor(_ context.Context, _ int64, day string) (bool, error) {
	if day <= s.last {
		return false, nil
	}
	s.last = day
	return true, nil
}

func TestRefillVigorOnNewDay(t *testing.T) {
	service := NewService(&stubCharacterRepo{}, zap.NewNop())
	service.SetVigorRefiller(&stubVigorRefiller{last: "2026-12-25"})
	char := &character.Character{ID: 1, Vigor: 3, MaxVigor: 100}
	evening := time.Date(2026, 12, 25, 16, 59, 0, 0, time.UTC)

	if err := service.RefillVigorOnNewDay(context.Background(), char, evening); err != nil || char.Vigor != 3 {
		t.Fatalf("same Vietnam day: vigor %d, err %v", char.Vigor, err)
	}
	if err := service.RefillVigorOnNewDay(context.Background(), char, evening.Add(time.Minute)); err != nil || char.Vigor != 100 {
		t.Fatalf("new Vietnam day: vigor %d, err %v", char.Vigor, err)
	}
}
