package monsterheart

import (
	"context"
	"errors"
	"testing"

	domainchar "mcgame-server/internal/domain/character"
	domainfeature "mcgame-server/internal/domain/statfeature"
	"mcgame-server/internal/gamedata/models"

	"go.uber.org/zap"
)

type memoryRepo struct {
	domainfeature.Repository
	state *domainfeature.CharacterFeatureState
}

func (m *memoryRepo) ListCharacterFeatureStates(context.Context, int64) ([]*domainfeature.CharacterFeatureState, error) {
	return []*domainfeature.CharacterFeatureState{m.state}, nil
}

func (m *memoryRepo) UpsertCharacterFeatureState(_ context.Context, state *domainfeature.CharacterFeatureState) error {
	m.state = state
	return nil
}

type tables struct{}

func (tables) GetMonsterHeart(id int) *models.CreaturehHeartTemplate {
	if id < 1 || id > 12 {
		return nil
	}
	color := (id - 1) % 6
	return &models.CreaturehHeartTemplate{ID: int64(id), Type: float64((id-1)/6 + 1), Color: float64(color), Exp: float64(color + 1), HeartTalent: 15000, PropType: 11, Propnum: 10000}
}

func (tables) GetHeartCombine(id int) *models.CreaturehCombineTemplate {
	kinds := map[int]string{1101: "1|1", 1102: "1|2"}[id/10]
	if kinds == "" {
		return nil
	}
	return &models.CreaturehCombineTemplate{ID: int64(id), PidCombine: "1|2", TypeCombine: kinds, PropType1: 4, PNum1: float64(id%10) * 100000}
}

func (tables) GetHeartVessel(id int) *models.CreaturehContainTemplate {
	return &models.CreaturehContainTemplate{ID: int64(id), Exp: 100, GoldNum: 50, Num: 10000 + 2000*float64(id%10-1)}
}

func (tables) GetHeartHole(id int) *models.CreaturehPointTemplate {
	kind := -1.0
	if id == 13 {
		kind = 2
	}
	return &models.CreaturehPointTemplate{ID: int64(id), Goldnum: 10, ItemID: 16, Num: 3, Quality: 6, Type: kind}
}

type limitedTables struct{ tables }

func (l limitedTables) GetHeartCombine(id int) *models.CreaturehCombineTemplate {
	tpl := l.tables.GetHeartCombine(id)
	if tpl != nil {
		tpl.MaxNum = -1
		if id%10 == 1 {
			tpl.MaxNum = 450000
		}
	}
	return tpl
}

type oneCharacter struct{ char domainchar.Character }

func (o *oneCharacter) FindByID(context.Context, int64) (*domainchar.Character, error) {
	char := o.char
	return &char, nil
}

func (o *oneCharacter) Update(_ context.Context, char *domainchar.Character) error {
	o.char = *char
	return nil
}

func newForge(gold int64, roll int) (*Service, *oneCharacter) {
	owner := &oneCharacter{char: domainchar.Character{ID: 1, Gold: gold}}
	service := NewService(&memoryRepo{}, zap.NewNop())
	service.SetForge(tables{}, owner)
	service.roll = func(int) int { return roll }
	return service, owner
}

func wantErr(t *testing.T, got, want error) {
	t.Helper()
	if !errors.Is(got, want) {
		t.Fatalf("error = %v, want %v", got, want)
	}
}

func TestHeartsInHolesMakeACombination(t *testing.T) {
	ctx := context.Background()
	service, owner := newForge(1000, 0)
	for _, heart := range []int{2, 9} {
		if _, _, err := service.AddHearts(ctx, 1, heart, 1); err != nil {
			t.Fatal(err)
		}
	}
	_, err := service.SetSlot(ctx, 1, 2, 1, 1)
	wantErr(t, err, ErrHoleClosed)
	for hole := 1; hole <= 3; hole++ {
		if _, _, err := service.OpenHole(ctx, 1, 1, hole, true); err != nil {
			t.Fatal(err)
		}
	}
	_, _, err = service.OpenHole(ctx, 1, 1, 1, true)
	wantErr(t, err, ErrHoleOpen)
	if owner.char.Gold != 970 {
		t.Fatalf("gold = %d", owner.char.Gold)
	}
	_, err = service.SetSlot(ctx, 1, 2, 3, 1)
	wantErr(t, err, ErrWrongKind)
	if _, err = service.SetSlot(ctx, 1, 9, 1, 1); err != nil {
		t.Fatal(err)
	}
	_, err = service.SetSlot(ctx, 1, 9, 2, 1)
	wantErr(t, err, ErrItemNotInBag)
	state, err := service.SetSlot(ctx, 1, 2, 2, 1)
	if err != nil {
		t.Fatal(err)
	}
	if got := state.HadActCombine[1][1102]; got != (CombineEntry{Color: 2, Talent: 30000}) {
		t.Fatalf("combination = %+v", state.HadActCombine[1])
	}
	bonuses := service.AggregateCharacterStatBonuses(ctx, 1)
	if attack := bonuses.Flat[domainchar.PropAttack]; attack != 60 {
		t.Fatalf("attack = %d, want 20 x 3 talents", attack)
	}
	service.SetForge(limitedTables{}, owner)
	if attack := service.AggregateCharacterStatBonuses(ctx, 1).Flat[domainchar.PropAttack]; attack != 45 {
		t.Fatalf("attack = %d, want the limit 45 of the white row", attack)
	}
	if speed := bonuses.Flat[domainchar.PropSpeed]; speed != 2 {
		t.Fatalf("speed = %d, want 1 from each heart", speed)
	}
	raised := *state
	raised.HeartBoxLev = map[int]int{1: 6}
	if higher := Bonuses(tables{}, &raised); higher.Flat[domainchar.PropSpeed] != 4 || higher.Flat[domainchar.PropAttack] != 120 {
		t.Fatalf("vessel 6: speed %d attack %d, want twice the hearts and the combination", higher.Flat[domainchar.PropSpeed], higher.Flat[domainchar.PropAttack])
	}
	if state, err = service.RemoveSlot(ctx, 1, 1, 1); err != nil || len(state.HadActCombine[1]) != 0 || state.Bag["shou"][9].N != 1 {
		t.Fatalf("take out: %v %+v", err, state)
	}
}

func TestFuseMeltAndRaise(t *testing.T) {
	ctx := context.Background()
	lucky, _ := newForge(0, 0)
	if _, _, err := lucky.AddHearts(ctx, 1, 1, 7); err != nil {
		t.Fatal(err)
	}
	state, _, made, err := lucky.Fuse(ctx, 1, FuseOrder{HeartID: 1, Count: 3, All: true})
	if err != nil || made != 2 || state.Bag["ren"][1].N != 1 || state.Bag["ren"][2].N != 2 {
		t.Fatalf("fuse all: %v made %d %+v", err, made, state.Bag["ren"])
	}
	if _, char, _, err := lucky.Melt(ctx, 1, 2, 2); err != nil || char.MonsterHeart != 4 {
		t.Fatalf("melt: %v", err)
	}
	_, _, _, err = lucky.Melt(ctx, 1, 2, 1)
	wantErr(t, err, ErrItemNotInBag)
	_, _, err = lucky.RaiseVessel(ctx, 1, 1)
	wantErr(t, err, ErrNoGold)

	unlucky, owner := newForge(CrystalGoldPrice+60, 99)
	if _, _, err := unlucky.AddHearts(ctx, 1, 1, 6); err != nil {
		t.Fatal(err)
	}
	_, _, _, err = unlucky.Fuse(ctx, 1, FuseOrder{HeartID: 1, Count: 2, UseCrystal: true})
	wantErr(t, err, ErrNoCrystal)
	state, _, made, err = unlucky.Fuse(ctx, 1, FuseOrder{HeartID: 1, Count: 2, All: true, UseCrystal: true, UseGold: true})
	if err != nil || made != 0 || state.Bag["ren"][1].N != 6 || owner.char.Gold != 60 {
		t.Fatalf("protected: %v made %d %+v gold %d", err, made, state.Bag["ren"], owner.char.Gold)
	}
	if state, _, _, err = unlucky.Fuse(ctx, 1, FuseOrder{HeartID: 1, Count: 2}); err != nil || state.Bag["ren"][1].N != 4 {
		t.Fatalf("unprotected: %v %+v", err, state)
	}
	if state, _, err = unlucky.RaiseVessel(ctx, 1, 1); err != nil || state.HeartBoxLev[1] != 2 || owner.char.Gold != 10 {
		t.Fatalf("raise: %v", err)
	}
}

type freeFirstHole struct{ tables }

func (freeFirstHole) GetHeartHole(id int) *models.CreaturehPointTemplate {
	return &models.CreaturehPointTemplate{ID: int64(id), ItemID: 16, Type: -1}
}

func TestAHoleWithoutPriceOpensForNothing(t *testing.T) {
	service, owner := newForge(0, 0)
	service.SetForge(freeFirstHole{}, owner)
	if price, err := service.HoleDiamonds(1, 1); err != nil || price.Count != 0 {
		t.Fatalf("price = %+v, %v", price, err)
	}
	if _, _, err := service.OpenHole(context.Background(), 1, 1, 1, true); err != nil {
		t.Fatal(err)
	}
}
