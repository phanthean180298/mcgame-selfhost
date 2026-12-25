// Open-sourced by BaoLT

package marriage

import (
	"context"
	"errors"
	"sync"
	"testing"
	"time"

	domainchar "mcgame-server/internal/domain/character"
	domainmarriage "mcgame-server/internal/domain/marriage"
	pkgerrors "mcgame-server/pkg/errors"

	"go.uber.org/zap"
)

type fakePeople struct {
	domainchar.Repository
	all map[int64]*domainchar.Character
}

func (f fakePeople) FindByID(_ context.Context, id int64) (*domainchar.Character, error) {
	return f.all[id], nil
}
func (f fakePeople) Update(context.Context, *domainchar.Character) error { return nil }

type fakeCouples struct {
	domainmarriage.Repository
	married map[int64]bool
}

func (f fakeCouples) FindByPartner(_ context.Context, id int64) (*domainmarriage.MarriageRecord, error) {
	if f.married[id] {
		return &domainmarriage.MarriageRecord{}, nil
	}
	return nil, pkgerrors.ErrNotFound
}

type fakeNotices struct {
	domainmarriage.Store
	seeking  map[int64]*domainmarriage.SeekingEntry
	requests []*domainmarriage.RequestEntry
	broken   error
}

func (f *fakeNotices) SaveSeeking(_ context.Context, entry *domainmarriage.SeekingEntry) error {
	if f.broken != nil {
		return f.broken
	}
	f.seeking[entry.CharacterID] = entry
	return nil
}
func (f *fakeNotices) NextRequestID(context.Context) (int64, error) {
	return int64(len(f.requests) + 1), nil
}
func (f *fakeNotices) SaveRequest(_ context.Context, entry *domainmarriage.RequestEntry) error {
	f.requests = append(f.requests, entry)
	return nil
}
func (f *fakeNotices) ListRequestsForCharacter(context.Context, int64) ([]*domainmarriage.RequestEntry, error) {
	return f.requests, nil
}

func newTestService(people ...*domainchar.Character) (*Service, *fakeNotices, map[int64]bool) {
	all := map[int64]*domainchar.Character{}
	for _, one := range people {
		all[one.ID] = one
	}
	notices, married := &fakeNotices{seeking: map[int64]*domainmarriage.SeekingEntry{}}, map[int64]bool{}
	return NewService(fakePeople{all: all}, fakeCouples{married: married}, notices, zap.NewNop()), notices, married
}

func person(id int64, gender int) *domainchar.Character {
	return &domainchar.Character{ID: id, Level: 30, Gender: gender, Money: 700_000, MoneyBind: 600_000}
}

func TestNotice_TakesOneMillionBoundFirst(t *testing.T) {
	one := person(1, 0)
	service, notices, _ := newTestService(one)
	purse, err := service.UpdateSeeking(context.Background(), 1, "Chào")
	if err != nil || purse.Money != 300_000 || purse.Bound != 0 || notices.seeking[1] == nil {
		t.Fatalf("purse %+v, notice %v, error %v", purse, notices.seeking[1], err)
	}
	if _, err := service.UpdateSeeking(context.Background(), 1, "Chào"); !errors.Is(err, ErrSilver) || one.Money != 300_000 {
		t.Fatalf("second notice: %v, silver %d", err, one.Money)
	}
}

func TestNotice_GivesSilverBackWhenItIsNotSaved(t *testing.T) {
	one := person(1, 0)
	service, notices, _ := newTestService(one)
	notices.broken = errors.New("down")
	if _, err := service.UpdateSeeking(context.Background(), 1, "Chào"); err == nil || one.Money != 700_000 || one.MoneyBind != 600_000 {
		t.Fatalf("error %v, purse %d and %d", err, one.Money, one.MoneyBind)
	}
}

func TestNotice_ManyAtOnceArePaidOneByOne(t *testing.T) {
	one := person(1, 0)
	one.Money, one.MoneyBind = 3_500_000, 0
	service, _, _ := newTestService(one)
	var wait sync.WaitGroup
	for range 50 {
		wait.Add(1)
		go func() {
			defer wait.Done()
			_, _ = service.UpdateSeeking(context.Background(), 1, "Chào")
		}()
	}
	wait.Wait()
	if one.Money != 500_000 {
		t.Fatalf("silver left %d", one.Money)
	}
}

func TestProposal_FollowsTheRules(t *testing.T) {
	people := []*domainchar.Character{person(1, 0), person(20, 0)}
	for id := int64(2); id <= 7; id++ {
		people = append(people, person(id, 1))
	}
	low := person(30, 0)
	low.Level = 29
	service, _, married := newTestService(append(people, low)...)
	ask := func(from, to int64, words string) error {
		return service.CreateRequest(context.Background(), from, to, "", words)
	}
	now := time.Date(2026, 12, 26, 12, 0, 0, 0, time.Local)
	service.now = func() time.Time { return now }
	married[7] = true
	for _, one := range []struct {
		from, to int64
		words    string
		want     error
	}{{1, 20, "a", ErrSameSex}, {30, 2, "a", ErrLevel}, {1, 7, "a", ErrTaken}, {7, 1, "a", ErrMarried}, {1, 2, " ", ErrWords}, {1, 2, "a", nil}, {1, 2, "a", ErrAskedToday}, {1, 3, "a", nil}, {1, 4, "a", nil}, {1, 5, "a", nil}, {1, 6, "a", nil}} {
		if err := ask(one.from, one.to, one.words); !errors.Is(err, one.want) {
			t.Fatalf("%d asks %d: %v, want %v", one.from, one.to, err, one.want)
		}
	}
	married[7] = false
	if err := ask(1, 7, "a"); !errors.Is(err, ErrAskedMany) {
		t.Fatalf("sixth proposal: %v", err)
	}
	now = now.AddDate(0, 0, 1)
	if err := ask(1, 2, "a"); err != nil {
		t.Fatalf("next day: %v", err)
	}
}
