// Open-sourced by BaoLT

package wedding

import (
	"context"
	"encoding/json"
	"errors"
	"testing"
	"time"

	"mcgame-server/internal/domain/character"
	"mcgame-server/internal/domain/marriage"
	pkgerrors "mcgame-server/pkg/errors"
)

type fakeStore map[int64][]byte

func (f fakeStore) SaveHall(_ context.Context, id int64, hall any) error {
	data, err := json.Marshal(hall)
	f[id] = data
	return err
}

func (f fakeStore) DeleteHall(_ context.Context, id int64) error {
	delete(f, id)
	return nil
}

func (f fakeStore) LoadHalls(_ context.Context, decode func([]byte) error) error {
	for _, data := range f {
		if err := decode(data); err != nil {
			return err
		}
	}
	return nil
}

type fakeMarriages struct{ held map[int64]bool }

func (f fakeMarriages) FindByPartner(_ context.Context, id int64) (*marriage.MarriageRecord, error) {
	if id > 4 {
		return nil, pkgerrors.ErrNotFound
	}
	first := (id-1)/2*2 + 1
	return &marriage.MarriageRecord{ID: first, Partner1ID: first, Partner2ID: first + 1}, nil
}

func (f fakeMarriages) IsWeddingHeld(_ context.Context, id int64) (bool, error) {
	return f.held[id], nil
}

func (f fakeMarriages) HoldWedding(_ context.Context, id int64, _ int) (bool, error) {
	if f.held[id] {
		return false, nil
	}
	f.held[id] = true
	return true, nil
}

type fakeCharacters map[int64]*character.Character

func (f fakeCharacters) FindByID(_ context.Context, id int64) (*character.Character, error) {
	return f[id], nil
}

func (f fakeCharacters) Update(context.Context, *character.Character) error { return nil }

type world struct {
	service *Service
	chars   fakeCharacters
	held    map[int64]bool
	now     time.Time
}

func newWorld() *world {
	w := &world{chars: fakeCharacters{}, held: map[int64]bool{}, now: time.Date(2026, 12, 24, 10, 0, 0, 0, time.Local)}
	for id := int64(1); id <= 5; id++ {
		w.chars[id] = &character.Character{ID: id, Money: 4_000_000}
	}
	w.service = NewService(fakeStore{}, fakeMarriages{w.held}, w.chars)
	w.service.now = func() time.Time { return w.now }
	return w
}

func wantError(t *testing.T, got, want error) {
	t.Helper()
	if !errors.Is(got, want) {
		t.Fatalf("error = %v, want %v", got, want)
	}
}

func TestBookingIsRefusedWhenItMustBe(t *testing.T) {
	w, ctx := newWorld(), context.Background()
	_, err := w.service.Book(ctx, 5, 1, 11, 0, 0)
	wantError(t, err, ErrNotMarried)
	_, err = w.service.Book(ctx, 5, 0, 11, 0, 0)
	wantError(t, err, ErrNotMarried)
	_, err = w.service.Book(ctx, 1, -1, 11, 0, 0)
	wantError(t, err, ErrInput)
	_, err = w.service.Book(ctx, 1, 1, 10, 5, 0)
	wantError(t, err, ErrTooSoon)
	if _, err = w.service.Book(ctx, 1, 1, 11, 0, 0); err != nil {
		t.Fatal(err)
	}
	_, err = w.service.Book(ctx, 2, 2, 15, 0, 0)
	wantError(t, err, ErrBooked)
	_, err = w.service.Book(ctx, 3, 1, 11, 30, 0)
	wantError(t, err, ErrSlotTaken)
	if _, err = w.service.Book(ctx, 3, 2, 11, 30, 0); err != nil {
		t.Fatal(err)
	}
}

func TestWeddingIsPaidOnceAndOnlyWhenHeld(t *testing.T) {
	w, ctx := newWorld(), context.Background()
	if _, err := w.service.Book(ctx, 1, 1, 11, 0, FlagInvited); err != nil {
		t.Fatal(err)
	}
	_, _, err := w.service.Hold(ctx, 1, 1, 1, true)
	wantError(t, err, ErrNotOpen)
	w.now = w.now.Add(time.Hour)
	_, _, err = w.service.Hold(ctx, 1, 2, 1, true)
	wantError(t, err, ErrWrongLine)
	_, _, err = w.service.Hold(ctx, 1, 1, 1, false)
	wantError(t, err, ErrPartnerAway)
	_, _, err = w.service.Hold(ctx, 1, 1, 3, true)
	wantError(t, err, ErrSilver)
	w.held[1] = true
	_, _, err = w.service.Hold(ctx, 1, 1, 1, true)
	wantError(t, err, ErrHeld)
	if w.chars[1].Money != 4_000_000 {
		t.Fatalf("silver after refusals = %d", w.chars[1].Money)
	}
	w.held[1] = false
	if _, silver, err := w.service.Hold(ctx, 1, 1, 1, true); err != nil || silver != 1_010_000 {
		t.Fatalf("silver = %d, err = %v", silver, err)
	}
	_, _, err = w.service.Hold(ctx, 2, 1, 1, true)
	wantError(t, err, ErrHeld)
	wantError(t, w.service.Cancel(ctx, 1), ErrHeld)
}

func TestGuestsNeedTheInvitationAndRingsAreAnnouncedOnce(t *testing.T) {
	w, ctx := newWorld(), context.Background()
	if _, err := w.service.Book(ctx, 1, 1, 11, 0, FlagInvited); err != nil {
		t.Fatal(err)
	}
	w.now = w.now.Add(time.Hour)
	if _, _, err := w.service.Hold(ctx, 1, 1, 1, true); err != nil {
		t.Fatal(err)
	}
	carries := func(yes bool) func(int) (bool, error) { return func(int) (bool, error) { return yes, nil } }
	_, err := w.service.Enter(ctx, 1, 3, 1, carries(false))
	wantError(t, err, ErrInvitation)
	if _, err = w.service.Enter(ctx, 1, 3, 1, carries(true)); err != nil {
		t.Fatal(err)
	}
	if _, both, _ := w.service.AcceptRing(ctx, 1); both {
		t.Fatal("ring accepted before the question")
	}
	if _, first, err := w.service.AskRings(ctx, 1); err != nil || !first {
		t.Fatal("rings not asked", err)
	}
	announced := 0
	for _, id := range []int64{1, 1, 2, 2} {
		if _, both, err := w.service.AcceptRing(ctx, id); err != nil {
			t.Fatal(err)
		} else if both {
			announced++
		}
	}
	if announced != 1 {
		t.Fatalf("announced %d times", announced)
	}
	w.now = w.now.Add(OpenFor)
	if halls, _ := w.service.Halls(ctx); len(halls) != 0 {
		t.Fatal("closed hall still listed")
	}
}
