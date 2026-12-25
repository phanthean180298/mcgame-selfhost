package quest

import (
	"context"
	"encoding/json"
	"errors"
	"testing"
	"time"

	appitem "mcgame-server/internal/application/item"
	apppet "mcgame-server/internal/application/pet"
	domainchar "mcgame-server/internal/domain/character"
	domainitem "mcgame-server/internal/domain/item"
	domainpet "mcgame-server/internal/domain/pet"
	domainquest "mcgame-server/internal/domain/quest"
	"mcgame-server/internal/gamedata"
	"mcgame-server/internal/gamedata/models"

	"go.uber.org/zap"
)

const (
	roomQuest    = 7100
	roomPet      = 501
	roomPotion   = 601
	roomFeather  = 602
	roomMaterial = 603
)

type roomCase struct {
	awards     []models.QuestAwardTemplate
	objectives []domainquest.Objective
	freeSlots  int
	material   int
	pets       int
	petPlaces  int
	at         int
	chosen     int64
	gives      []int
	want       error
}

func TestCompleteQuest_NeedsRoomForTheWholeReward(t *testing.T) {
	item := func(id, num int) models.QuestAwardTemplate {
		return models.QuestAwardTemplate{ItemID: float64(id), Num: float64(num), Type: 29}
	}
	pet := models.QuestAwardTemplate{ItemID: roomPet, Num: 1, Type: awardTypePet}
	collect := []domainquest.Objective{{Type: domainquest.ObjectiveCollectItem, Target: roomMaterial, Required: 5, Current: 5, Quality: -1}}

	cases := map[string]roomCase{
		"pet places full":                   {awards: []models.QuestAwardTemplate{pet}, freeSlots: 3, pets: 2, petPlaces: 2, want: ErrNoPetRoom},
		"one pet place left":                {awards: []models.QuestAwardTemplate{pet}, freeSlots: 3, pets: 1, petPlaces: 2},
		"bag full":                          {awards: []models.QuestAwardTemplate{item(roomPotion, 1)}, want: ErrNoBagRoom},
		"room for one of two rewards":       {awards: []models.QuestAwardTemplate{item(roomPotion, 1), item(roomFeather, 1)}, freeSlots: 1, want: ErrNoBagRoom},
		"two parts of one stack":            {awards: []models.QuestAwardTemplate{item(roomPotion, 4), item(roomPotion, 6)}, freeSlots: 1},
		"more than one stack":               {awards: []models.QuestAwardTemplate{item(roomPotion, 11)}, freeSlots: 1, want: ErrNoBagRoom},
		"handed items leave a place":        {awards: []models.QuestAwardTemplate{item(roomPotion, 1)}, objectives: collect, material: 5},
		"handed items leave a stack behind": {awards: []models.QuestAwardTemplate{item(roomPotion, 1)}, objectives: collect, material: 6, want: ErrNoBagRoom},
	}
	for name, test := range cases {
		t.Run(name, func(t *testing.T) { checkRoom(t, test) })
	}
}

func checkRoom(t *testing.T, test roomCase) {
	t.Helper()
	ctx, logger := context.Background(), zap.NewNop()
	char := &domainchar.Character{ID: 1, Level: 10, PetMaxNum: test.petPlaces}
	chars, items := &questTestCharacterRepo{char: char}, newQuestTestItemRepo()
	quests := newQuestTestQuestRepo()

	manager := gamedata.NewManager(nil, logger)
	awards := make([]json.RawMessage, len(test.awards))
	for i, award := range test.awards {
		award.ID, award.Qid = int64(i+1), roomQuest
		awards[i] = mustQuestJSON(t, award)
	}
	load(t, manager, models.TableQuest, mustQuestJSON(t, models.QuestTemplate{ID: roomQuest, At: float64(test.at)}))
	load(t, manager, models.TableQuestAward, awards...)
	load(t, manager, models.TableCreature, mustQuestJSON(t, models.CreatureTemplate{ID: roomPet, Name: "Pet"}))
	load(t, manager, models.TableItemTemplate,
		mustQuestJSON(t, models.ItemTemplateTemplate{ID: roomPotion, StackMax: 10}),
		mustQuestJSON(t, models.ItemTemplateTemplate{ID: roomFeather, StackMax: 10}),
		mustQuestJSON(t, models.ItemTemplateTemplate{ID: roomMaterial, StackMax: 10}))

	petRepo := newQuestTestPetRepo()
	for i := range test.pets {
		petRepo.pets[int64(i+1)] = &domainpet.Pet{ID: int64(i + 1), CharacterID: 1}
	}
	petService := apppet.NewService(petRepo, logger)
	petService.SetCharacterRepository(chars)
	petService.SetGameDataManager(manager)
	itemService := appitem.NewService(items, logger)
	itemService.SetGameDataManager(manager)
	fillBag(t, items, test)

	progress := &domainquest.QuestProgress{CharacterID: 1, QuestID: roomQuest, Status: domainquest.QuestStatusActive, Objectives: test.objectives, StartedAt: time.Now()}
	if err := quests.Save(ctx, progress); err != nil {
		t.Fatal(err)
	}
	service := NewService(quests, logger)
	service.SetGameDataManager(manager)
	service.SetCharacterRepository(chars)
	service.SetItemService(itemService)
	service.SetPetService(petService)
	itemsBefore := len(items.items)

	_, _, err := service.CompleteQuestChoosing(ctx, 1, roomQuest, test.chosen)
	if !errors.Is(err, test.want) {
		t.Fatalf("hand-in: %v, want %v", err, test.want)
	}
	stored, _ := quests.FindByCharacterAndQuest(ctx, 1, roomQuest)
	if test.want != nil {
		if stored.Status != domainquest.QuestStatusActive || len(items.items) != itemsBefore || len(petRepo.pets) != test.pets {
			t.Fatal("a refused hand-in changed something")
		}
		return
	}
	if stored.Status == domainquest.QuestStatusActive {
		t.Fatal("the quest is still open")
	}
	for _, template := range test.gives {
		if count, _ := itemService.CountCarriedItemsByTemplateID(ctx, 1, template); count != 1 {
			t.Fatalf("%d of item %d given", count, template)
		}
	}
	if len(test.gives) > 0 && len(items.items) != itemsBefore+len(test.gives) {
		t.Fatalf("%d items given, want %d", len(items.items)-itemsBefore, len(test.gives))
	}
	if test.awards[0].Type == awardTypePet && len(petRepo.pets) != test.pets+1 {
		t.Fatal("the pet was not given")
	}
}

func load(t *testing.T, manager *gamedata.Manager, table string, rows ...json.RawMessage) {
	t.Helper()
	if err := manager.GetCache().LoadTable(table, rows); err != nil {
		t.Fatal(err)
	}
}

func fillBag(t *testing.T, items *questTestItemRepo, test roomCase) {
	t.Helper()
	for slot := range domainitem.DefaultBagSlots - test.freeSlots {
		filler := &domainitem.Item{CharacterID: 1, TemplateID: 999, SlotType: domainitem.SlotTypeBag, SlotIndex: slot, StackCount: 1}
		if slot == 0 && test.material > 0 {
			filler.TemplateID, filler.StackCount = roomMaterial, test.material
		}
		if err := items.Create(context.Background(), filler); err != nil {
			t.Fatal(err)
		}
	}
}
