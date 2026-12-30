// The buffs of the pay officer: one hour, once a day each, the count goes back when a buff cannot start, and the
// double experience adds to the books.
package buff

import (
	"context"
	"errors"
	"testing"
	"time"
)

type memoryCounts map[string]int

func (m memoryCounts) Add(_ context.Context, _ int64, day time.Time, kind string, step int) (int, error) {
	m[day.Format(time.DateOnly)+kind] += step
	return m[day.Format(time.DateOnly)+kind], nil
}

func (m memoryCounts) Move(_ context.Context, _ int64, day time.Time, kind string, from, to int) (bool, error) {
	key := day.Format(time.DateOnly) + kind
	if done, ok := m[key]; !ok || done != from {
		return false, nil
	}
	m[key] = to
	return true, nil
}

func TestDailyDoubleLastsOneHourOnceADay(t *testing.T) {
	ctx := context.Background()
	for _, step := range []struct {
		double DailyDouble
		buffs  int
	}{{DailySpirit, 1}, {DailyExp, 2}} {
		s, _ := foodService(t, 100, SpiritDouble, ExpDouble, PetExpDouble)
		s.SetDailyCounts(memoryCounts{})
		started, err := s.TakeDailyDouble(ctx, 1, step.double)
		if err != nil || len(started) != step.buffs {
			t.Fatalf("%s: started %d buffs, %v", step.double.kind, len(started), err)
		}
		for _, b := range started {
			if b.DurationTotal != 3600 || b.ExpiresAt == nil {
				t.Fatalf("buff %d lasts %d seconds, want 3600", b.BuffID, b.DurationTotal)
			}
		}
		if _, err := s.TakeDailyDouble(ctx, 1, step.double); !errors.Is(err, ErrDoubleTaken) {
			t.Fatalf("%s: second take = %v, want ErrDoubleTaken", step.double.kind, err)
		}
	}
}

func TestFailedDailyDoubleCanBeTakenAgain(t *testing.T) {
	s, _ := foodService(t, 100, ExpDouble)
	s.SetDailyCounts(memoryCounts{})
	for range 2 {
		if _, err := s.TakeDailyDouble(context.Background(), 1, DailyExp); !errors.Is(err, ErrUnknownBuffID) {
			t.Fatalf("error = %v, want ErrUnknownBuffID", err)
		}
	}
}

func TestDoubleSpiritRate(t *testing.T) {
	s, _ := foodService(t, 100, SpiritDouble)
	if rate := s.SpiritRate(context.Background(), 1); rate != 1 {
		t.Fatalf("rate without the buff = %d", rate)
	}
	startBuff(t, s, timed(SpiritDouble, time.Hour))
	if rate := s.SpiritRate(context.Background(), 1); rate != 2 {
		t.Fatalf("rate with the buff = %d", rate)
	}
}

func TestDoubleExperienceAddsToTheBooks(t *testing.T) {
	s, _ := foodService(t, 100, ExpDouble, PetExpDouble, ExpHalfMore, ExpTriple)
	for _, step := range []struct {
		buffID         int
		character, pet float64
	}{{ExpDouble, 2, 1}, {PetExpDouble, 2, 2}, {ExpHalfMore, 3.5, 3.5}, {ExpTriple, 5, 5}} {
		startBuff(t, s, timed(step.buffID, time.Hour))
		if character, pet := s.ExpRates(context.Background(), 1); character != step.character || pet != step.pet {
			t.Fatalf("after buff %d rates = %v, %v", step.buffID, character, pet)
		}
	}
}
