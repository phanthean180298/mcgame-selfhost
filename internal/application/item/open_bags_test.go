package item

import (
	"context"
	"encoding/json"
	"errors"
	"strings"
	"testing"

	domainchar "mcgame-server/internal/domain/character"
	domainitem "mcgame-server/internal/domain/item"
	domainpet "mcgame-server/internal/domain/pet"
	"mcgame-server/internal/gamedata"
	"mcgame-server/internal/gamedata/models"
	pkgerrors "mcgame-server/pkg/errors"

	"go.uber.org/zap"
)

type roomForPets struct {
	petBagTestPetService
	free  int
	given int
}

func (s *roomForPets) HasPetCapacity(_ context.Context, _ int64, incoming int) (bool, error) {
	return s.given+incoming <= s.free, nil
}

func (s *roomForPets) ContractPetsWithAwardQuality(ctx context.Context, charID int64, ids []int, _ float64) ([]*domainpet.Pet, error) {
	s.given += len(ids)
	return s.ContractPets(ctx, charID, ids)
}

func bagsService(t *testing.T, freePets int) (*Service, *itemServiceTestRepo, *roomForPets) {
	t.Helper()
	manager := gamedata.NewManager(nil, zap.NewNop())
	loadItemTemplate(t, manager, models.ItemTemplateTemplate{ID: 2959, Name: "Túi Pet", Type: 550, UseType: 1, ReqLevel: 10, StackMax: 1})
	loadCreatureTemplate(t, manager, models.CreatureTemplate{ID: 2221, Name: "Moltres"})
	loadAwardTemplate(t, manager, models.ItemAwardTemplate{ID: 1, ItemID: 2959, AwardID: 2221, Type: 12, Count: 1, Rate: 100, Quality: 1.5})
	repo := newItemServiceTestRepo()
	svc := NewService(repo, zap.NewNop())
	svc.SetGameDataManager(manager)
	pets := &roomForPets{free: freePets}
	svc.SetPetService(pets)
	return svc, repo, pets
}

func putBag(t *testing.T, repo *itemServiceTestRepo, template, at, count int, bound bool) *domainitem.Item {
	t.Helper()
	bag := domainitem.NewItem(1, template, domainitem.ItemTypeConsumable, domainitem.SlotTypeBag, at)
	bag.StackCount, bag.IsBound = count, bound
	if err := repo.Create(context.Background(), bag); err != nil {
		t.Fatal(err)
	}
	return bag
}

func bagsLeft(repo *itemServiceTestRepo, template int) (count int) {
	for _, one := range repo.items {
		if one.TemplateID == template {
			count += one.StackCount
		}
	}
	return count
}

func opener(level int) *domainchar.Character { return &domainchar.Character{ID: 1, Level: level} }

func TestOpenBagsTakesPilesOfTheSameLock(t *testing.T) {
	svc, repo, pets := bagsService(t, 50)
	first := putBag(t, repo, 2959, 0, 1, false)
	putBag(t, repo, 2959, 1, 3, false)
	putBag(t, repo, 2959, 2, 5, true)
	if most, err := svc.BagsToOpen(context.Background(), 1, first.ID); err != nil || most != 4 {
		t.Fatalf("most %d, %v", most, err)
	}
	opened, err := svc.OpenBags(context.Background(), opener(10), first.ID, 3)
	if err != nil {
		t.Fatal(err)
	}
	if opened.Count != 3 || opened.Stopped != nil || pets.given != 3 || bagsLeft(repo, 2959) != 6 || len(opened.Changes) != 2 {
		t.Fatalf("opened %+v, pets %d, left %d", opened, pets.given, bagsLeft(repo, 2959))
	}
	if words := opened.Result["message"].(string); !strings.HasPrefix(words, "Đã mở 3 Túi Pet: Pet x3") {
		t.Fatal(words)
	}
}

func TestOpenBagsStopsWithoutRoomAndKeepsTheRest(t *testing.T) {
	svc, repo, pets := bagsService(t, 2)
	bag := putBag(t, repo, 2959, 0, 5, false)
	opened, err := svc.OpenBags(context.Background(), opener(10), bag.ID, 5)
	if err != nil {
		t.Fatal(err)
	}
	var refusal UseRefusal
	if opened.Count != 2 || pets.given != 2 || bagsLeft(repo, 2959) != 3 || !errors.As(opened.Stopped, &refusal) || refusal != noPetRoom {
		t.Fatalf("opened %d, pets %d, left %d, stopped %v", opened.Count, pets.given, bagsLeft(repo, 2959), opened.Stopped)
	}
	if _, err := svc.OpenBags(context.Background(), opener(10), bag.ID, 3); !errors.Is(err, pkgerrors.ErrInventoryFull) || bagsLeft(repo, 2959) != 3 {
		t.Fatalf("a bag was taken without room: %v", err)
	}
}

func TestOpenBagsRefusesWrongNumbersAndStrangers(t *testing.T) {
	svc, repo, pets := bagsService(t, 50)
	bag := putBag(t, repo, 2959, 0, 5, false)
	for _, count := range []int{-1, 0, 6, MostBagsAtOnce + 1} {
		if _, err := svc.OpenBags(context.Background(), opener(10), bag.ID, count); err == nil {
			t.Fatalf("count %d was taken", count)
		}
	}
	if _, err := svc.OpenBags(context.Background(), &domainchar.Character{ID: 2, Level: 10}, bag.ID, 2); err == nil {
		t.Fatal("a stranger opened the bag")
	}
	if _, err := svc.OpenBags(context.Background(), opener(9), bag.ID, 2); !errors.Is(err, pkgerrors.ErrInsufficientLevel) {
		t.Fatal(err)
	}
	if pets.given != 0 || bagsLeft(repo, 2959) != 5 {
		t.Fatal("a refused call changed something")
	}
}

func TestOpenBagsLeavesChoiceBagsAlone(t *testing.T) {
	svc, repo, _ := bagsService(t, 50)
	loadAwardTemplate(t, svc.gameDataRec, models.ItemAwardTemplate{
		ID: 2, ItemID: 2959, AwardID: 2221, Type: 12, Count: 1, Rate: 100, Payload: map[string]interface{}{models.AwardPayloadChoiceKey: true},
	})
	bag := putBag(t, repo, 2959, 0, 5, false)
	if most, err := svc.BagsToOpen(context.Background(), 1, bag.ID); err != nil || most != 1 {
		t.Fatalf("most %d, %v", most, err)
	}
	if _, err := svc.OpenBags(context.Background(), opener(10), bag.ID, 2); !errors.Is(err, pkgerrors.ErrCannotUseItem) {
		t.Fatal(err)
	}
}

func TestOpenBagsOpensUnidentifiedMapsAtOnce(t *testing.T) {
	svc, repo, _ := treasureTestService(t)
	raw, err := json.Marshal(models.PlanTemplate{ID: 1, St: treasurePlan, Ti: treasureItemTable, Ii: 721, N: 2, R: 1})
	if err != nil {
		t.Fatal(err)
	}
	if err := svc.gameDataRec.GetCache().LoadTable(models.TablePlan, []json.RawMessage{raw}); err != nil {
		t.Fatal(err)
	}
	bag := putBag(t, repo, 41, 0, 5, true)
	opened, err := svc.OpenBags(context.Background(), opener(50), bag.ID, 4)
	if err != nil {
		t.Fatal(err)
	}
	if opened.Count != 4 || bagsLeft(repo, 41) != 1 || bagsLeft(repo, 3388) != 0 || bagsLeft(repo, 721) != 8 {
		t.Fatalf("opened %d, maps %d, identified %d, prizes %d", opened.Count, bagsLeft(repo, 41), bagsLeft(repo, 3388), bagsLeft(repo, 721))
	}
}
