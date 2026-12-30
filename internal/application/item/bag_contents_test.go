package item

import (
	"context"
	"encoding/json"
	"fmt"
	"maps"
	"os"
	"regexp"
	"slices"
	"strconv"
	"testing"

	"go.uber.org/zap"

	"mcgame-server/internal/domain/character"
	domainitem "mcgame-server/internal/domain/item"
	"mcgame-server/internal/gamedata"
	"mcgame-server/internal/gamedata/models"
)

const seedFolder = "../../../supabase/seeds/"

var (
	bagSeedRow  = regexp.MustCompile(`(?m)^    \((\d+), (\d+), (\d+), (\d+), (\d+), (\d+), ([\d.]+), (\d+), '(\{[^']*\})'\)`)
	ruleSeedRow = regexp.MustCompile(`(?m)^    \((\d+), '([a-z]+)', '`)
)

func seededBags(t *testing.T) (*gamedata.Manager, map[int][]*models.ItemAwardTemplate) {
	t.Helper()
	raw, err := os.ReadFile(seedFolder + "data_bag_contents.sql")
	if err != nil {
		t.Fatal(err)
	}
	var rows []json.RawMessage
	for _, m := range bagSeedRow.FindAllStringSubmatch(string(raw), -1) {
		rows = append(rows, fmt.Appendf(nil, `{"id":%s,"item_id":%s,"award_id":%s,"type":%s,"count":%s,"rate":%s,"quality":%s,"pre_name_type":%s,"payload":%s}`,
			m[1], m[2], m[3], m[4], m[5], m[6], m[7], m[8], m[9]))
	}
	manager := gamedata.NewManager(nil, zap.NewNop())
	for _, m := range bagSeedRow.FindAllStringSubmatch(string(raw), -1) {
		id, _ := strconv.Atoi(m[3])
		tpl := *statedTpl(id)
		tpl.StackMax = 99999
		loadItemTemplate(t, manager, tpl)
	}
	if err := manager.GetCache().LoadTable(models.TableItemAward, rows); err != nil {
		t.Fatal(err)
	}
	bags := map[int][]*models.ItemAwardTemplate{}
	for _, m := range bagSeedRow.FindAllStringSubmatch(string(raw), -1) {
		id, _ := strconv.Atoi(m[2])
		bags[id] = manager.GetItemAwardsByItemID(id)
	}
	if len(rows) < 1000 || len(bags) < 500 {
		t.Fatalf("seed holds only %d rows for %d bags", len(rows), len(bags))
	}
	return manager, bags
}

func openSeeded(t *testing.T, manager *gamedata.Manager, bag int, locked bool) (*ItemEffectResult, *awardEffectTestPetService) {
	t.Helper()
	pets := &awardEffectTestPetService{}
	svc := NewService(newItemServiceTestRepo(), zap.NewNop())
	svc.SetGameDataManager(manager)
	svc.SetPetService(pets)
	h := &awardEffectHandler{itemService: svc, gameData: manager}
	tpl := statedTpl(bag)
	if !h.CanHandle(tpl) {
		t.Fatalf("bag %d is not opened by its rows", bag)
	}
	result, err := h.Apply(context.Background(), nil, &character.Character{ID: 1}, &domainitem.Item{IsBound: locked}, tpl)
	if err != nil {
		t.Fatalf("bag %d: %v", bag, err)
	}
	return result, pets
}

func TestBagContents_EveryBagGivesItsRowsWithTheLockOfTheBag(t *testing.T) {
	manager, bags := seededBags(t)
	for bag, rows := range bags {
		if _, drawn := bookBags[bag]; drawn {
			continue
		}
		if rows[0].IsChoice() {
			result, _ := openSeeded(t, manager, bag, true)
			if result.ConsumeItem || result.GiftBox == nil || result.GiftBox.GetNum != 1 || len(result.GiftBox.Choices) != len(rows) || len(result.GrantedItems) != 0 {
				t.Errorf("choice bag %d: %+v", bag, result)
			}
			continue
		}
		for _, locked := range []bool{false, true} {
			want, got, wantPets := map[string]int{}, map[string]int{}, 0
			for _, row := range rows {
				if row.Type == petTableType {
					wantPets += int(row.Count)
					continue
				}
				want[fmt.Sprintf("%v/%d", row.Type == gearTableType, int(row.AwardID))] += int(row.Count)
			}
			result, _ := openSeeded(t, manager, bag, locked)
			for _, item := range result.GrantedItems {
				got[fmt.Sprintf("%v/%d", item.Item.ItemType == domainitem.ItemTypeEquipment, item.TemplateID)] += item.Count
				if item.IsBound != locked || item.Item.IsBound != locked {
					t.Errorf("bag %d locked %v gives %+v", bag, locked, item)
				}
			}
			if !result.ConsumeItem || !maps.Equal(want, got) || len(result.Pets) != wantPets {
				t.Errorf("bag %d gives %v and %d pets, want %v and %d", bag, got, len(result.Pets), want, wantPets)
			}
		}
	}
}

func TestBagContents_PetsKeepTheirExactQualityAndGearItsColour(t *testing.T) {
	manager, bags := seededBags(t)
	for _, want := range []struct {
		bag, choices, quality int
		exact                 float64
	}{{6081, 9, 16, 1.63}, {3691, 11, 19, 1.9}, {3847, 7, 25, 2.5}, {4817, 9, 14, 1.4}, {3377, 3, 15, 0}, {3846, 3, 20, 0}, {3639, 2, 0, 0}} {
		result, _ := openSeeded(t, manager, want.bag, false)
		if len(result.GiftBox.Choices) != want.choices || result.GiftBox.Choices[0].Quality != want.quality || result.GiftBox.Choices[0].PetQuality != want.exact {
			t.Errorf("bag %d offers %+v", want.bag, result.GiftBox.Choices[0])
		}
	}
	result, pets := openSeeded(t, manager, 4599, true)
	if len(pets.templateIDs) != 12 || pets.templateIDs[0] != 1672 || pets.awardQuality != 1.5 || len(result.GrantedItems) != 0 {
		t.Errorf("large pet bag: %v of %v beside %v", pets.templateIDs, pets.awardQuality, result.GrantedItems)
	}
	for bag, rows := range bags {
		isPet := func(r *models.ItemAwardTemplate) bool { return int(r.Type) == petTableType }
		if !rows[0].IsChoice() && slices.ContainsFunc(rows, isPet) && slices.ContainsFunc(rows, func(r *models.ItemAwardTemplate) bool { return !isPet(r) }) {
			t.Errorf("pet bag %d holds other things too", bag)
		}
		if rows[0].IsChoice() || !slices.ContainsFunc(rows, func(r *models.ItemAwardTemplate) bool { return r.Color() > 0 }) {
			continue
		}
		result, _ := openSeeded(t, manager, bag, false)
		for _, row := range rows {
			if row.Color() > 0 && !slices.ContainsFunc(result.GrantedItems, func(g *GrantedItemResult) bool {
				return g.TemplateID == int(row.AwardID) && g.Item.ColorCode == row.Color()
			}) {
				t.Errorf("bag %d loses the colour %d of %d", bag, row.Color(), int(row.AwardID))
			}
		}
	}
}

func TestItemRules_ThePageKnowsTheRulesOfTheServer(t *testing.T) {
	raw, err := os.ReadFile(seedFolder + "data_item_rules.sql")
	if err != nil {
		t.Fatal(err)
	}
	_, bags := seededBags(t)
	svc := NewService(newItemServiceTestRepo(), zap.NewNop())
	handlers := map[string]ItemEffectHandler{
		"money": &moneyBookEffectHandler{}, "title": &titleItemEffectHandler{}, "exp": &expChestEffectHandler{},
		"points": &pointEffectHandler{service: svc}, "rune": &runeBagEffectHandler{service: svc},
		"fairy": &fairyBoxEffectHandler{service: svc}, "stone": &stoneBagEffectHandler{service: svc},
	}
	seeded := map[int]string{}
	for _, m := range ruleSeedRow.FindAllStringSubmatch(string(raw), -1) {
		id, _ := strconv.Atoi(m[1])
		seeded[id] = m[2]
	}
	for id := 1; id < 10000; id++ {
		if len(bags[id]) > 0 && seeded[id] != "" {
			t.Errorf("item %d has rows and a rule", id)
		}
		_, plan := planBags[id]
		if (plan || isGemBag(id)) != (seeded[id] == "plan") {
			t.Errorf("item %d: seed says %q", id, seeded[id])
		}
		for kind, h := range handlers {
			if got := h.CanHandle(statedTpl(id)); seeded[id] == kind && !got {
				t.Errorf("item %d: seed says %s, the server has no such rule", id, kind)
			} else if got && len(bags[id]) > 0 {
				t.Errorf("item %d has rows and the rule %s", id, kind)
			}
		}
	}
}
