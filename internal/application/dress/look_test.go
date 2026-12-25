// Open-sourced by BaoLT

// Only an activated costume or flyer of the right kind can be worn as a look, as the panel offers it.
package dress

import (
	"context"
	"errors"
	"testing"

	domainchar "mcgame-server/internal/domain/character"

	"github.com/google/uuid"
)

func TestLookNeedsAnActivatedDressOfItsKind(t *testing.T) {
	const before = `{"book":{"1001":1,"2001":1},"recipe":{},"bag":{"crystal":0,"jewel":0},"extract":0,"score":0,"fakeDressId":0,"fakeFlyDressId":0}`
	char := domainchar.NewCharacter(uuid.New(), "tester", 1, 0)
	char.ID, char.DressInfo = 1011, before
	service := newDressTestService(t, char, `{"id":1001,"type":1}`, `{"id":1002,"type":1}`, `{"id":2001,"type":2}`, `{"id":2002,"type":2}`)
	ctx := context.Background()
	refusals := []struct {
		name string
		call func(context.Context, int64, int64) (string, error)
		id   int64
		want error
	}{
		{"costume not activated", service.SetFakeDress, 1002, ErrNotActivated},
		{"flyer as costume", service.SetFakeDress, 2001, ErrInvalidDress},
		{"unknown costume", service.SetFakeDress, 9999, ErrInvalidDress},
		{"flyer not activated", service.SetFakeFlyerDress, 2002, ErrNotActivated},
		{"costume as flyer", service.SetFakeFlyerDress, 1001, ErrInvalidDress},
	}
	for _, refusal := range refusals {
		if _, err := refusal.call(ctx, char.ID, refusal.id); !errors.Is(err, refusal.want) {
			t.Fatalf("%s: got %v, want %v", refusal.name, err, refusal.want)
		}
	}
	if char.DressInfo != before {
		t.Fatalf("a refusal changed the wardrobe: %s", char.DressInfo)
	}
	if _, err := service.SetFakeDress(ctx, char.ID, 1001); err != nil {
		t.Fatal(err)
	}
	if _, err := service.SetFakeFlyerDress(ctx, char.ID, 2001); err != nil {
		t.Fatal(err)
	}
}
