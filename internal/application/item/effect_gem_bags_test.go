// The bags of Quảng Trường Kỳ Thạch against the table Phan approved, with the original prize groups of the seed.
package item

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"regexp"
	"testing"

	domainitem "mcgame-server/internal/domain/item"
	"mcgame-server/internal/domain/rewardbook"
	"mcgame-server/internal/gamedata"
	"mcgame-server/internal/gamedata/models"

	"go.uber.org/zap"
)

func gemTestService(t *testing.T, plans ...models.PlanTemplate) (*Service, *itemServiceTestRepo) {
	t.Helper()
	manager := gamedata.NewManager(nil, zap.NewNop())
	seen := map[int]bool{}
	for i := range plans {
		plans[i].ID = int64(i + 1)
		if id := int(plans[i].Ii); !seen[id] {
			seen[id] = true
			loadItemTemplate(t, manager, models.ItemTemplateTemplate{ID: int64(id), Name: fmt.Sprintf("Món %d", id), Type: 550, StackMax: 99999})
		}
	}
	rows := make([]json.RawMessage, 0, len(plans))
	for _, plan := range plans {
		raw, err := json.Marshal(plan)
		if err != nil {
			t.Fatal(err)
		}
		rows = append(rows, raw)
	}
	if err := manager.GetCache().LoadTable(models.TablePlan, rows); err != nil {
		t.Fatal(err)
	}
	repo := newItemServiceTestRepo()
	svc := NewService(repo, zap.NewNop())
	svc.SetGameDataManager(manager)
	return svc, repo
}

func rolls(values ...float64) func() float64 {
	at := 0
	return func() float64 { at++; return values[(at-1)%len(values)] }
}

func TestGemBagGivesOnePrizeOfEachGroup(t *testing.T) {
	plans := []models.PlanTemplate{
		{Ii: 3740, N: 25, R: 1, B: 1, Ti: 29, St: "3-1525"}, {Ii: 3815, N: 5, R: 1, B: 1, Ti: 29, St: "3-1525"},
		{Ii: 4196, N: 1, R: 1, B: 1, Ti: 29, St: "3-1531"},
		{Ii: 4712, N: 1, R: 0.5, B: 1, Ti: 29, St: "3-1546"},
	}
	for _, tc := range []struct {
		name   string
		chance float64
		want   map[int]int
	}{
		{"medal won", 0.49, map[int]int{3740: 25, 4196: 1, 4712: 1}},
		{"medal missed", 0.5, map[int]int{3740: 25, 4196: 1}},
	} {
		svc, _ := gemTestService(t, plans...)
		result, err := svc.openGemBag(context.Background(), 1, false, gemBagGroups(4705), rolls(tc.chance, 0))
		if err != nil {
			t.Fatal(err)
		}
		got := map[int]int{}
		for _, one := range result.GrantedItems {
			got[one.TemplateID] += one.Count
			if !one.Item.IsBound {
				t.Errorf("%s: %d is not locked", tc.name, one.TemplateID)
			}
		}
		if fmt.Sprint(got) != fmt.Sprint(tc.want) || !result.ConsumeItem {
			t.Errorf("%s: %v, want %v", tc.name, got, tc.want)
		}
	}
}

func TestGemBagStaysShutWithoutRoomOrRows(t *testing.T) {
	svc, repo := gemTestService(t, models.PlanTemplate{Ii: 3740, N: 5, R: 1, Ti: 29, St: "3-1522"})
	if _, err := svc.openGemBag(context.Background(), 1, false, gemBagGroups(4699), rolls(0)); err == nil {
		t.Error("a bag with a group without rows was opened")
	}
	free, err := svc.GetBagRemainingSlots(context.Background(), 1)
	if err != nil {
		t.Fatal(err)
	}
	for slot := range free {
		filler := domainitem.NewItem(1, 1, domainitem.ItemTypeEquipment, domainitem.SlotTypeBag, slot)
		_ = repo.Create(context.Background(), filler)
	}
	var refusal UseRefusal
	if _, err := svc.openGemBag(context.Background(), 1, false, gemBagGroups(4698), rolls(0)); !errors.As(err, &refusal) {
		t.Errorf("full bag: %v", err)
	}
}

func TestGemBagsUseGroupsOfTheOriginalData(t *testing.T) {
	raw, err := os.ReadFile(seedFolder + "data_tbl_plan.sql")
	if err != nil {
		t.Fatal(err)
	}
	for bag := firstGemBag; bag <= lastGemBag; bag++ {
		groups := gemBagGroups(bag)
		if len(groups) == 0 {
			t.Errorf("bag %d has no group", bag)
		}
		for _, group := range groups {
			if !regexp.MustCompile(`'` + group + `'`).Match(raw) {
				t.Errorf("bag %d: group %s is not in the data", bag, group)
			}
		}
		if !(&eventItemEffectHandler{service: &Service{gameDataRec: gamedata.NewManager(nil, zap.NewNop())}}).CanHandle(statedTpl(bag)) {
			t.Errorf("bag %d is not opened by its groups", bag)
		}
	}
}

func TestGemBagFollowsTheAdminPageAtOnce(t *testing.T) {
	t.Cleanup(func() { _ = gemBags.Set(nil) })
	if err := gemBags.Set([]rewardbook.Row{{"item": 4698, "group": 1545}}); err != nil {
		t.Fatal(err)
	}
	if got := gemBagGroups(4698); len(got) != 1 || got[0] != "3-1545" {
		t.Errorf("groups %v", got)
	}
	if gemBags.Set([]rewardbook.Row{{"item": 4692, "group": 1545}}) == nil {
		t.Error("a bag of something else was taken")
	}
	svc, _ := gemTestService(t, models.PlanTemplate{Ii: 3740, N: 5, R: 1, Ti: 29, St: "3-1545"})
	if _, err := svc.openGemBag(context.Background(), 1, false, gemBagGroups(4699), rolls(0)); err == nil {
		t.Error("a bag without groups was opened")
	}
}
