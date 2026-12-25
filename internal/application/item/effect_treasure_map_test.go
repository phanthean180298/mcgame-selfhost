package item

import (
	"context"
	"encoding/json"
	"errors"
	"math"
	"testing"

	domainchar "mcgame-server/internal/domain/character"
	domainitem "mcgame-server/internal/domain/item"
	domainpet "mcgame-server/internal/domain/pet"
	"mcgame-server/internal/gamedata"
	"mcgame-server/internal/gamedata/models"

	"go.uber.org/zap"
)

type treasureTestPets struct {
	petBagTestPetService
	growth float64
	locked bool
}

func (s *treasureTestPets) ContractPetsWithAwardQuality(ctx context.Context, charID int64, ids []int, quality float64) ([]*domainpet.Pet, error) {
	s.growth, s.locked = quality, domainpet.SourceLocked(ctx)
	return s.ContractPets(ctx, charID, ids)
}

func treasureTestService(t *testing.T) (*Service, *itemServiceTestRepo, *treasureTestPets) {
	t.Helper()
	manager := gamedata.NewManager(nil, zap.NewNop())
	rows := []json.RawMessage{}
	for _, tpl := range []models.ItemTemplateTemplate{
		{ID: 16, Type: 600, Color: -1, Name: "Kim Cương", StackMax: 99}, {ID: 721, Name: "Hình Nhân", Type: 500, StackMax: 99},
		{ID: 41, Type: 500, UseType: 1, ReqLevel: 40, StackMax: 99}, {ID: 42, Type: 500, UseType: 1, ReqLevel: 50, StackMax: 99},
		{ID: 3388, Type: 500, UseType: 1, ReqLevel: 40, StackMax: 1}, {ID: 3389, Type: 500, UseType: 1, ReqLevel: 50, StackMax: 1},
	} {
		raw, err := json.Marshal(tpl)
		if err != nil {
			t.Fatal(err)
		}
		rows = append(rows, raw)
	}
	if err := manager.GetCache().LoadTable(models.TableItemTemplate, rows); err != nil {
		t.Fatal(err)
	}
	loadCreatureTemplate(t, manager, models.CreatureTemplate{ID: 1088, Name: "Camy"})
	repo := newItemServiceTestRepo()
	svc := NewService(repo, zap.NewNop())
	svc.SetGameDataManager(manager)
	pets := &treasureTestPets{}
	svc.SetPetService(pets)
	return svc, repo, pets
}

func treasureTestMap(repo *itemServiceTestRepo, template, count int, bound bool) *domainitem.Item {
	it := domainitem.NewItem(1, template, domainitem.ItemTypeConsumable, domainitem.SlotTypeBag, 0)
	it.StackCount, it.IsBound = count, bound
	_ = repo.Create(context.Background(), it)
	return it
}

func TestTreasureMapIsIdentifiedAndKeepsItsLock(t *testing.T) {
	for raw, identified := range map[int]int{41: 3388, 42: 3389} {
		svc, repo, _ := treasureTestService(t)
		it := treasureTestMap(repo, raw, 2, true)
		used, result, err := svc.UseItem(context.Background(), &domainchar.Character{ID: 1, Level: 50}, it.ID, nil)
		if err != nil {
			t.Fatal(err)
		}
		given := result["granted_items"].([]*GrantedItemResult)
		if used.StackCount != 1 || len(given) != 1 || given[0].TemplateID != identified || !given[0].Item.IsBound {
			t.Fatalf("map %d: left %d, given %+v", raw, used.StackCount, given)
		}
	}
}

func TestClosedTreasureKeepsTheMap(t *testing.T) {
	treasureOpen = false
	t.Cleanup(func() { treasureOpen = true })
	svc, repo, _ := treasureTestService(t)
	it := treasureTestMap(repo, 3388, 1, false)
	_, _, err := svc.UseItem(context.Background(), &domainchar.Character{ID: 1, Level: 50}, it.ID, nil)
	var refusal UseRefusal
	if !errors.As(err, &refusal) {
		t.Fatalf("error %v", err)
	}
	if kept, err := repo.FindByID(context.Background(), it.ID); err != nil || kept.StackCount != 1 {
		t.Fatal("the map must stay in the bag")
	}
}

func TestTreasureGivesItsPrizes(t *testing.T) {
	svc, _, pets := treasureTestService(t)
	var news []string
	svc.SetTreasureNews(func(words string) { news = append(news, words) })
	pool := []*models.PlanTemplate{
		{ID: 1, Ti: 29, Ii: 16, N: 1, Q: 6, R: 0.5, B: 0}, {ID: 2, Ti: 12, Ii: 1088, N: 1, Q: 19, R: 0.001, B: 1}, {ID: 3, Ti: 29, Ii: 721, N: 2, R: 0.499},
	}
	rolls := []float64{0, 0.5005, 0.9}
	next := func() float64 { roll := rolls[0]; rolls = rolls[1:]; return roll }
	result, err := svc.openTreasure(context.Background(), &domainchar.Character{ID: 1, Name: "An"}, true, 3, pool, next)
	if err != nil {
		t.Fatal(err)
	}
	if len(result.GrantedItems) != 2 || len(result.Pets) != 1 || math.Abs(pets.growth-1.9) > 1e-9 || !pets.locked {
		t.Fatalf("items %d, pets %d, growth %v, locked %v", len(result.GrantedItems), len(result.Pets), pets.growth, pets.locked)
	}
	if diamond := result.GrantedItems[0].Item; diamond.ColorCode != 2 || !diamond.IsBound {
		t.Fatalf("diamond %+v", diamond)
	}
	if result.Message != "Kho báu: Kim Cương cấp 3 x1, Camy x1, Hình Nhân x2" {
		t.Fatal(result.Message)
	}
	if len(news) != 1 || news[0] != "Chúc mừng An trong lúc đào kho báu đã may mắn nhận được Camy 1 cái." {
		t.Fatal(news)
	}
}

func TestTreasureNeedsRoomBeforeTheDraw(t *testing.T) {
	svc, _, pets := treasureTestService(t)
	pets.capacityConfigured = true
	pool := []*models.PlanTemplate{{ID: 1, Ti: 29, Ii: 16, N: 1, R: 1}}
	draw := func() float64 { t.Fatal("drawn without room"); return 0 }
	_, err := svc.openTreasure(context.Background(), &domainchar.Character{ID: 1}, false, 1, pool, draw)
	if err == nil || err.Error() != "Cần 1 chỗ trống cho pet để mở kho báu." {
		t.Fatal(err)
	}
	_, err = svc.openTreasure(context.Background(), &domainchar.Character{ID: 1}, false, 100000, pool, draw)
	if err == nil || err.Error() != "Cần 100000 ô trống trong túi để mở kho báu." {
		t.Fatal(err)
	}
}

func TestTreasurePoolLeavesOutRetiredAndEmptyRows(t *testing.T) {
	pool := treasurePool([]*models.PlanTemplate{
		{ID: 1, Ti: 29, Ii: 2260, N: 1, R: 0.01}, {ID: 2, Ti: 29, Ii: 24, N: 1, R: 0}, {ID: 3, Ti: 29, Ii: 16, N: 1, R: 0.8},
	})
	if len(pool) != 1 || pool[0].ID != 3 {
		t.Fatalf("pool %+v", pool)
	}
	if got := drawTreasure(pool, 0.9999999); got.ID != 3 {
		t.Fatal(got.ID)
	}
}
