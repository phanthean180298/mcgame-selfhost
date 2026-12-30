package quest

import (
	"context"
	"encoding/json"
	"errors"
	"os"
	"strconv"
	"strings"
	"testing"
	"time"

	appitem "mcgame-server/internal/application/item"
	domainchar "mcgame-server/internal/domain/character"
	domainitem "mcgame-server/internal/domain/item"
	domainquest "mcgame-server/internal/domain/quest"
	"mcgame-server/internal/gamedata"
	"mcgame-server/internal/gamedata/models"

	"go.uber.org/zap"
)

const exchangeQuest = 2774

type fakePoints struct {
	left   int
	broken bool
}

func (f *fakePoints) SpendPoints(_ context.Context, _ int64, points int) (bool, error) {
	if f.broken {
		return false, errors.New("down")
	}
	if f.left < points {
		return false, nil
	}
	f.left -= points
	return true, nil
}

func (f *fakePoints) ReturnPoints(_ context.Context, _ int64, points int) error {
	f.left += points
	return nil
}

func exchangeTemplate() models.QuestTemplate {
	return models.QuestTemplate{ID: exchangeQuest, Type: 6, MoneyType: 3, MoneyNum: 8, Rt: 13, Rn: 6, At: 1, StartText: "có thể đổi lấy 8 kim phiếu, mau"}
}

func TestMaterialExchange_HandIn(t *testing.T) {
	cases := map[string]struct {
		points    *fakePoints
		color     int
		paid      int64
		left      int
		wantError bool
	}{
		"material and points":     {points: &fakePoints{left: 10}, color: 3, paid: 80, left: 4},
		"exactly enough points":   {points: &fakePoints{left: 6}, color: 3, paid: 80},
		"too few points":          {points: &fakePoints{left: 5}, color: 3, left: 5, wantError: true},
		"material of lower level": {points: &fakePoints{left: 10}, color: 2, left: 10, wantError: true},
		"points not reachable":    {points: &fakePoints{left: 10, broken: true}, color: 3, left: 10, wantError: true},
	}
	for name, test := range cases {
		t.Run(name, func(t *testing.T) {
			ctx, logger := context.Background(), zap.NewNop()
			char := &domainchar.Character{ID: 1, Level: 60}
			items, quests := newQuestTestItemRepo(), newQuestTestQuestRepo()
			manager := gamedata.NewManager(nil, logger)
			load(t, manager, models.TableQuest, mustQuestJSON(t, exchangeTemplate()))
			load(t, manager, models.TableItemTemplate, mustQuestJSON(t, models.ItemTemplateTemplate{ID: roomMaterial, StackMax: 10}))
			material := &domainitem.Item{CharacterID: 1, TemplateID: roomMaterial, ItemType: domainitem.ItemTypeConsumable, ColorCode: test.color, SlotType: domainitem.SlotTypeBag, StackCount: 1}
			if err := items.Create(ctx, material); err != nil {
				t.Fatal(err)
			}
			itemService := appitem.NewService(items, logger)
			itemService.SetGameDataManager(manager)
			progress := &domainquest.QuestProgress{CharacterID: 1, QuestID: exchangeQuest, Status: domainquest.QuestStatusActive, StartedAt: time.Now(),
				Objectives: []domainquest.Objective{{Type: domainquest.ObjectiveCollectItem, Target: roomMaterial, Required: 1, Quality: 11, ItemTableType: 29}}}
			if err := quests.Save(ctx, progress); err != nil {
				t.Fatal(err)
			}
			service := NewService(quests, logger)
			service.SetGameDataManager(manager)
			service.SetCharacterRepository(&questTestCharacterRepo{char: char})
			service.SetItemService(itemService)
			service.SetActivityPoints(test.points)

			_, _, err := service.CompleteQuest(ctx, 1, exchangeQuest)
			if (err != nil) != test.wantError {
				t.Fatalf("hand-in: %v", err)
			}
			if char.GoldBind != test.paid || test.points.left != test.left {
				t.Fatalf("paid %d with %d points left, want %d and %d", char.GoldBind, test.points.left, test.paid, test.left)
			}
			if kept := len(items.items) == 1; kept != test.wantError {
				t.Fatalf("material kept: %v", kept)
			}
		})
	}
}

func TestMaterialExchange_ClosedWithoutPoints(t *testing.T) {
	manager := gamedata.NewManager(nil, zap.NewNop())
	load(t, manager, models.TableQuest, mustQuestJSON(t, exchangeTemplate()))
	service := NewService(nil, zap.NewNop())
	service.SetGameDataManager(manager)
	if _, err := service.spendExchangePoints(context.Background(), 1, exchangeQuest); !errors.Is(err, errActivityPointsClosed) {
		t.Fatalf("got %v", err)
	}
}

func TestMaterialExchange_OriginalTable(t *testing.T) {
	raw, err := os.ReadFile("../../../docs/database/game_data/TBL_QUEST.json")
	if err != nil {
		t.Fatal(err)
	}
	var table struct {
		Records []map[string]string `json:"records"`
	}
	if err := json.Unmarshal(raw, &table); err != nil {
		t.Fatal(err)
	}
	number := func(row map[string]string, key string) float64 {
		value, _ := strconv.ParseFloat(row[key], 64)
		return value
	}
	want := map[int][2]float64{411: {6, 60}, 463: {8, 80}, 425: {30, 300}, 457: {40, 400}}
	found := map[int]int{}
	for _, row := range table.Records {
		tpl := &models.QuestTemplate{Type: number(row, "type"), MoneyType: number(row, "moneyType"), MoneyNum: number(row, "moneyNum"),
			Rt: number(row, "rt"), Rn: number(row, "rn"), StartText: row["startText"]}
		if !isMaterialExchange(tpl) {
			if moneyOf(tpl) != tpl.MoneyNum || startTextOf(tpl) != tpl.StartText {
				t.Fatalf("quest %s changed", row["id"])
			}
			continue
		}
		npc := int(number(row, "startNpc"))
		found[npc]++
		if pays := want[npc]; tpl.MoneyNum != pays[0] || moneyOf(tpl) != pays[1] {
			t.Fatalf("quest %s of %d: %v pays %v", row["id"], npc, tpl.MoneyNum, moneyOf(tpl))
		}
		if !strings.Contains(startTextOf(tpl), strconv.Itoa(int(want[npc][1]))+" kim phiếu") {
			t.Fatalf("quest %s tells another sum: %s", row["id"], startTextOf(tpl))
		}
	}
	for npc := range want {
		if found[npc] != 5 {
			t.Fatalf("npc %d has %d exchanges", npc, found[npc])
		}
	}
}
