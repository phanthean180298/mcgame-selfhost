// Wing and feather rules: prices, limits, rates and stats as the client's panel states them.
package item

import (
	"strconv"
	"testing"

	"mcgame-server/internal/domain/character"
	domainitem "mcgame-server/internal/domain/item"
	"mcgame-server/internal/gamedata/models"
)

func testWing(color, holes, templateID int) *domainitem.Item {
	it := &domainitem.Item{TemplateID: templateID, ItemType: domainitem.ItemTypeEquipment, ColorCode: color + 1, Properties: map[string]interface{}{}}
	for slot := 1; slot <= holes; slot++ {
		it.Properties["t"+strconv.Itoa(slot)] = 0
	}
	return it
}

func TestWingHoleCostFollowsTheColourAndHoleNumber(t *testing.T) {
	cases := []struct {
		color, holes, count int
		allowed             bool
	}{{0, 0, 1, true}, {0, 1, 1, true}, {0, 2, 5, true}, {2, 4, 0, false}, {3, 5, 25, true}, {3, 6, 0, false}, {4, 9, 625, true}, {4, 10, 0, false}}
	for _, c := range cases {
		count, allowed := WingHoleCostFor(testWing(c.color, c.holes, 1674))
		if count != c.count || allowed != c.allowed {
			t.Errorf("colour %d holes %d: got %d %v", c.color, c.holes, count, allowed)
		}
	}
	if wingHoleDigits(5) != 32 || wingHoleDigits(10) != 55 || wingHoleDigits(0) != 0 {
		t.Error("hole digits do not match the client")
	}
}

func TestWingJoinRates(t *testing.T) {
	same := []*domainitem.Item{testWing(1, 0, 1), testWing(1, 0, 1), testWing(1, 0, 1), testWing(1, 0, 1)}
	if rate, ok := WingJoinRate(testWing(1, 0, 1), same); !ok || rate != 80 {
		t.Errorf("same kind: %d %v", rate, ok)
	}
	if rate, ok := WingJoinRate(testWing(1, 0, 2), same); !ok || rate != 60 {
		t.Errorf("other kind: %d %v", rate, ok)
	}
	if _, ok := WingJoinRate(testWing(1, 0, wingUnmixableID), same); ok {
		t.Error("the light wing joined with another kind")
	}
	if _, ok := WingJoinRate(testWing(2, 0, 1), same); ok {
		t.Error("colours differ")
	}
	if _, ok := WingJoinRate(testWing(4, 0, 1), []*domainitem.Item{testWing(4, 0, 1), testWing(4, 0, 1), testWing(4, 0, 1), testWing(4, 0, 1)}); ok {
		t.Error("an orange wing cannot go higher")
	}
	ten := make([]*domainitem.Item, 10)
	for i := range ten {
		ten[i] = testWing(2, 0, 1)
	}
	if rate, ok := WingSeniorJoinRate(testWing(2, 0, 1), ten); !ok || rate != 100 {
		t.Errorf("senior: %d %v", rate, ok)
	}
	if _, ok := WingSeniorJoinRate(testWing(2, 0, 1), ten[:3]); ok {
		t.Error("three wings are too few")
	}
}

func TestWingStarRate(t *testing.T) {
	if WingStarRate(0, 5) != 100 || WingStarRate(2, 5) != 90 || WingStarRate(2, 1) != 18 || WingStarRate(9, 5) != 30 || WingStarRate(10, 5) != 0 {
		t.Error("star rates do not match the panel")
	}
}

func feather(id, kind, color int, props ...float64) *models.ItemTemplateTemplate {
	tpl := &models.ItemTemplateTemplate{ID: int64(id), Kind: FeatherKind, Type: float64(kind), Color: float64(color), NextJewelTid: 9}
	if len(props) > 1 {
		tpl.I1, tpl.N1 = props[0], props[1]
	}
	if len(props) > 3 {
		tpl.I2, tpl.N2 = props[2], props[3]
	}
	return tpl
}

func TestFeatherPlacement(t *testing.T) {
	known := map[int]*models.ItemTemplateTemplate{
		1: feather(1, 1401, 1, 1, 100), 2: feather(2, 1404, 1, 11, 10), 3: feather(3, 1404, 1, 12, 10), 4: feather(4, 1404, 1, 13, 10), 5: feather(5, 1402, 3, 5, 100),
	}
	lookup := func(id int) *models.ItemTemplateTemplate { return known[id] }
	wing := testWing(1, 4, 1)
	wing.Properties["t1"] = 1
	if CanSetFeather(wing, 3, known[1], lookup) || !CanSetFeather(wing, 2, known[1], lookup) {
		t.Error("type A fits once on each side")
	}
	if CanSetFeather(wing, 1, known[2], lookup) || CanSetFeather(wing, 5, known[2], lookup) || CanSetFeather(wing, 3, known[5], lookup) {
		t.Error("a used hole, a missing hole or a better colour was accepted")
	}
	orange := testWing(4, 10, 1)
	orange.Properties["t1"], orange.Properties["t3"] = 2, 3
	if CanSetFeather(orange, 5, known[4], lookup) || CanSetFeather(orange, 5, known[2], lookup) || !CanSetFeather(orange, 5, known[1], lookup) {
		t.Error("type D fits twice on each side, with different properties")
	}
}

func TestFeatherRatesAndStats(t *testing.T) {
	if rate, ok := FeatherUpgradeRate(feather(1, 1401, 3), 2); !ok || rate != 65 {
		t.Errorf("upgrade: %d %v", rate, ok)
	}
	if rate, ok := FeatherMixRate(feather(1, 1401, 4, 1, 5, 3, 5), 4); !ok || rate != 100 {
		t.Errorf("mix: %d %v", rate, ok)
	}
	bonuses := character.NewEquipmentStatBonuses()
	addFeatherStats(&bonuses, 1, feather(1, 1401, 4, 1, 50, 11, 10))
	addFeatherStats(&bonuses, 2, feather(1, 1401, 4, 1, 50))
	if bonuses.Flat[character.PropAttack] != 50 || bonuses.Float[character.PropConfusion] != 10 {
		t.Errorf("stats: %+v", bonuses)
	}
}
