// Limits and saving of the manor: experience waits at each threshold, points return on a new day,
// only friends can be robbed, and money comes back when the manor cannot be saved.
package farm

import (
	"context"
	"encoding/json"
	"errors"
	"testing"
	"time"

	domainchar "mcgame-server/internal/domain/character"
	domainfarm "mcgame-server/internal/domain/farm"
	domainsocial "mcgame-server/internal/domain/social"
	"mcgame-server/internal/gamedata"

	"go.uber.org/zap"
)

type stubEstateFriends struct{ friends []int64 }

func (r stubEstateFriends) FindFriends(context.Context, int64) ([]*domainsocial.Relationship, error) {
	var list []*domainsocial.Relationship
	for _, id := range r.friends {
		list = append(list, &domainsocial.Relationship{OtherID: id})
	}
	return list, nil
}

type brokenEstateRepo struct{ *stubMagicEstateRepo }

func (brokenEstateRepo) Upsert(context.Context, *domainfarm.MagicEstateProfile) error {
	return errors.New("database is away")
}

func estateFixture(t *testing.T, level, exp int) (*stubMagicEstateCharacterRepo, *stubMagicEstateRepo, *gamedata.Manager) {
	t.Helper()
	data := gamedata.NewManager(nil, zap.NewNop())
	if err := data.GetCache().LoadTable("TBL_MINERAL_TEMPLATE", []json.RawMessage{json.RawMessage(`{"id":1,"act_pnt":100,"money":10000,"num":100,"tid":7,"time":60}`)}); err != nil {
		t.Fatal(err)
	}
	chars := &stubMagicEstateCharacterRepo{characters: map[int64]*domainchar.Character{1: {ID: 1, Level: level, MoneyBind: 50000}}}
	profile := domainfarm.NewMagicEstateProfile(1, level)
	profile.Exp = exp
	return chars, &stubMagicEstateRepo{profiles: map[int64]*domainfarm.MagicEstateProfile{1: profile}}, data
}

func TestManorExpWaitsAtTheThreshold(t *testing.T) {
	for exp, want := range map[int]int{0: 1, 59: 60, 60: 60, 61: 62, 240: 240, 640: 640, 1920: 1920, 1921: 1921} {
		chars, estates, data := estateFixture(t, 50, exp)
		result, err := NewMagicEstateService(estates, chars, nil, data, zap.NewNop()).AddMineral(context.Background(), 1, 1, 1)
		if err != nil {
			t.Fatal(err)
		}
		if result.Profile.Exp != want || result.CappedExp != (exp == want) {
			t.Fatalf("exp %d became %d (capped %v), want %d", exp, result.Profile.Exp, result.CappedExp, want)
		}
	}
}

func TestManorNeedsLevelTwenty(t *testing.T) {
	chars, estates, data := estateFixture(t, 19, 0)
	if _, err := NewMagicEstateService(estates, chars, nil, data, zap.NewNop()).AddMineral(context.Background(), 1, 1, 1); !errors.Is(err, ErrMagicEstateLevelTooLow) {
		t.Fatalf("err = %v", err)
	}
}

func TestManorGivesMoneyBackWhenItCannotSave(t *testing.T) {
	chars, estates, data := estateFixture(t, 50, 0)
	if _, err := NewMagicEstateService(brokenEstateRepo{estates}, chars, nil, data, zap.NewNop()).AddMineral(context.Background(), 1, 1, 1); err == nil {
		t.Fatal("expected an error")
	}
	if got := chars.characters[1].MoneyBind; got != 50000 {
		t.Fatalf("money = %d", got)
	}
}

func TestOnlyFriendsCanBeRobbed(t *testing.T) {
	chars, estates, data := estateFixture(t, 50, 0)
	chars.characters[2] = &domainchar.Character{ID: 2, Level: 10}
	service := NewMagicEstateService(estates, chars, stubEstateFriends{friends: []int64{3}}, data, zap.NewNop())
	if _, err := service.SteelMine(context.Background(), 1, 2, 1); !errors.Is(err, ErrMagicEstateNotFriend) {
		t.Fatalf("stranger: %v", err)
	}
	if _, err := service.SteelMine(context.Background(), 1, 1, 1); err == nil {
		t.Fatal("robbed the own manor")
	}
}

func TestFarmBagSlotIsTakenOnceAndCanComeBack(t *testing.T) {
	chars, estates, data := estateFixture(t, 50, 0)
	service := NewMagicEstateService(estates, chars, nil, data, zap.NewNop())
	ctx := context.Background()
	if _, err := service.PutInFarmBag(ctx, 1, 7, 90, 0); err != nil {
		t.Fatal(err)
	}
	taken, err := service.TakeFarmBagSlot(ctx, 1, 0)
	if err != nil || taken == nil || taken.Num != 90 {
		t.Fatalf("taken = %+v, %v", taken, err)
	}
	if again, _ := service.TakeFarmBagSlot(ctx, 1, 0); again != nil {
		t.Fatalf("taken twice: %+v", again)
	}
}

func TestManorPointsReturnOnANewDay(t *testing.T) {
	now := time.Date(2026, 12, 25, 0, 30, 0, 0, time.FixedZone("ICT", 7*3600))
	for name, tt := range map[string]struct {
		saved time.Time
		want  int
	}{
		"yesterday": {now.Add(-time.Hour), 650},
		"today":     {now.Add(-10 * time.Minute), 5},
		"never":     {time.Time{}, 5},
	} {
		profile := domainfarm.NewMagicEstateProfile(1, 40)
		profile.Actpoint, profile.SavedAt = 5, tt.saved
		profile.Normalize(50, now)
		if profile.Actpoint != tt.want || profile.MaxActpoint != 650 {
			t.Fatalf("%s: %d/%d, want %d/650", name, profile.Actpoint, profile.MaxActpoint, tt.want)
		}
	}
}
