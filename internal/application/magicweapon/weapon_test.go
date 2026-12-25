// Actions on the main weapon: what they cost, what they change and what a refusal leaves alone.
package magicweapon

import (
	"context"
	"encoding/json"
	"strconv"
	"testing"

	appitem "mcgame-server/internal/application/item"
	domainchar "mcgame-server/internal/domain/character"
	domainitem "mcgame-server/internal/domain/item"
	domainmw "mcgame-server/internal/domain/magicweapon"
	"mcgame-server/internal/gamedata"
	"mcgame-server/internal/gamedata/models"
	pkgerrors "mcgame-server/pkg/errors"

	"go.uber.org/zap"
)

const (
	weaponID, otherID, stoneID = int64(1), int64(2), int64(3)
	weaponTpl, otherTpl        = 1348, 1349
)

type fakeItems struct {
	domainitem.Repository
	items  map[int64]*domainitem.Item
	next   int64
	refuse int
}

func (r *fakeItems) FindByID(_ context.Context, id int64) (*domainitem.Item, error) {
	if it, ok := r.items[id]; ok {
		return it, nil
	}
	return nil, pkgerrors.ErrItemNotFound
}

func (r *fakeItems) FindByCharacterAndSlotType(_ context.Context, _ int64, slot domainitem.SlotType) ([]*domainitem.Item, error) {
	var found []*domainitem.Item
	for _, it := range r.items {
		if it.SlotType == slot {
			found = append(found, it)
		}
	}
	return found, nil
}

func (r *fakeItems) FindFirstEmptySlot(_ context.Context, _ int64, slot domainitem.SlotType, size int) (int, error) {
	used := map[int]bool{}
	for _, it := range r.items {
		if it.SlotType == slot {
			used[it.SlotIndex] = true
		}
	}
	for i := range size {
		if !used[i] {
			return i, nil
		}
	}
	return 0, pkgerrors.ErrInventoryFull
}

func (r *fakeItems) Create(_ context.Context, it *domainitem.Item) error {
	if it.TemplateID == r.refuse {
		return pkgerrors.ErrInventoryFull
	}
	r.next++
	it.ID = 1000 + r.next
	r.items[it.ID] = it
	return nil
}

func (r *fakeItems) Update(_ context.Context, it *domainitem.Item) error {
	r.items[it.ID] = it
	return nil
}

func (r *fakeItems) UpdateStack(_ context.Context, id int64, count int) error {
	r.items[id].StackCount = count
	return nil
}

func (r *fakeItems) Delete(_ context.Context, id int64) error {
	delete(r.items, id)
	return nil
}

type fakeChars struct{ char *domainchar.Character }

func (r fakeChars) FindByID(context.Context, int64) (*domainchar.Character, error) {
	return r.char, nil
}
func (r fakeChars) Update(context.Context, *domainchar.Character) error { return nil }

func load[T any](t *testing.T, data *gamedata.Manager, table string, rows ...T) {
	t.Helper()
	raw := make([]json.RawMessage, 0, len(rows))
	for _, row := range rows {
		encoded, err := json.Marshal(row)
		if err != nil {
			t.Fatal(err)
		}
		raw = append(raw, encoded)
	}
	if err := data.GetCache().LoadTable(table, raw); err != nil {
		t.Fatal(err)
	}
}

func mainWeapon(id int64, tpl, level int, first, second float64) *domainitem.Item {
	it := &domainitem.Item{ID: id, CharacterID: 1, TemplateID: tpl, ItemType: domainitem.ItemTypeEquipment,
		SlotType: domainitem.SlotTypeBag, SlotIndex: int(id), StackCount: 1, IsBound: true, StarLevel: level}
	domainmw.SetPropFloat(it, domainmw.PropKeyMainPropNum1, first)
	domainmw.SetPropFloat(it, domainmw.PropKeyMainPropNum2, second)
	return it
}

func newWeaponCase(t *testing.T, spirit int64, stoneTpl, stones int, weapons ...*domainitem.Item) (*Service, *fakeItems, *domainchar.Character) {
	t.Helper()
	data := gamedata.NewManager(nil, zap.NewNop())
	tpl := models.EquiptTemplateTemplate{ID: weaponTpl, Kind: domainmw.ItemKind, Type: domainmw.ItemTypeMain,
		MainPropNum1: 1618, MainPropNum2: 46, ArtifactSkill: "4879|7-2|7-3|7-4", StackMax: 1}
	other := tpl
	other.ID = otherTpl
	load(t, data, models.TableEquiptTemplate, tpl, other)
	load(t, data, models.TableItemTemplate, models.ItemTemplateTemplate{ID: domainmw.StoneRepair, StackMax: 99},
		models.ItemTemplateTemplate{ID: domainmw.StoneSkill, StackMax: 99})
	load(t, data, models.TableArtifact,
		models.ArtifactTemplate{ID: 1, Tid: weaponTpl, Level: 1, PropNum1: 1462, PropNum2: 41, ItemNum: 10, SpiritNum: 100000, Rate: 100},
		models.ArtifactTemplate{ID: 2, Tid: weaponTpl, Level: 2, PropNum1: 3236, PropNum2: 92, ItemNum: 10, SpiritNum: 200000, Rate: 0})
	load(t, data, models.TablePlan, models.PlanTemplate{ID: 1, St: "7-2", T: 7, Ii: 4764}, models.PlanTemplate{ID: 2, St: "7-2", T: 7, Ii: 4777},
		models.PlanTemplate{ID: 3, St: "7-3", T: 7, Ii: 4795})
	repo := &fakeItems{items: map[int64]*domainitem.Item{
		stoneID: {ID: stoneID, CharacterID: 1, TemplateID: stoneTpl, ItemType: domainitem.ItemTypeConsumable, SlotIndex: 3, StackCount: stones,
			SlotType: domainitem.SlotTypeBag},
	}}
	for _, weapon := range weapons {
		repo.items[weapon.ID] = weapon
	}
	char := &domainchar.Character{ID: 1, Level: 100, Spirituality: strconv.FormatInt(spirit, 10)}
	items := appitem.NewService(repo, zap.NewNop())
	items.SetGameDataManager(data)
	return NewService(items, repo, fakeChars{char}, data, zap.NewNop()), repo, char
}

func numbers(it *domainitem.Item) [2]float64 {
	return [2]float64{domainmw.PropFloat(it, domainmw.PropKeyMainPropNum1), domainmw.PropFloat(it, domainmw.PropKeyMainPropNum2)}
}

func TestLevelUpCostsTheClientPriceAndKeepsTheNumbers(t *testing.T) {
	weapon := mainWeapon(weaponID, weaponTpl, 3, 800, 20)
	s, _, char := newWeaponCase(t, 2470000, 0, 1, weapon)
	res, _, _, err := s.UpgradeMagicWeapon(context.Background(), 1, weaponID)
	if err != nil || !res.Success || weapon.StarLevel != 4 || weapon.ColorCode != 2 || res.NextRequire != 4032000 {
		t.Fatalf("result %+v, level %d, color %d, err %v", res, weapon.StarLevel, weapon.ColorCode, err)
	}
	if char.Spirituality != "0" || numbers(weapon) != [2]float64{800, 20} {
		t.Fatalf("spirit %s, numbers %v", char.Spirituality, numbers(weapon))
	}
	if res, _, _, err = s.UpgradeMagicWeapon(context.Background(), 1, weaponID); err != nil || res.Success || weapon.StarLevel != 4 {
		t.Fatalf("a level without spirit points: %+v, %v", res, err)
	}
}

func TestStageChargesOneRowAtATime(t *testing.T) {
	weapon := mainWeapon(weaponID, weaponTpl, 20, 1456, 41)
	s, repo, char := newWeaponCase(t, 300000, domainmw.StoneStageEigh, 25, weapon)
	res, _, err := s.StageMagicWeapon(context.Background(), 1, weaponID, stoneID)
	if err != nil || !res.Success || numbers(weapon) != [2]float64{1462, 41} || res.StoneRemaining != 15 || char.Spirituality != "200000" {
		t.Fatalf("first charge: %+v, %v, spirit %s, err %v", res, numbers(weapon), char.Spirituality, err)
	}
	res, _, err = s.StageMagicWeapon(context.Background(), 1, weaponID, stoneID)
	if err != nil || !res.Success || numbers(weapon) != [2]float64{1462, 41} || res.StoneRemaining != 5 || char.Spirituality != "0" {
		t.Fatalf("failed charge: %+v, %v, spirit %s, err %v", res, numbers(weapon), char.Spirituality, err)
	}
	if _, _, err = s.StageMagicWeapon(context.Background(), 1, weaponID, stoneID); err == nil || repo.items[stoneID].StackCount != 5 {
		t.Fatalf("too few crystals: err %v, left %d", err, repo.items[stoneID].StackCount)
	}
}

func TestStageNeedsAFullRankSeven(t *testing.T) {
	weapon := mainWeapon(weaponID, weaponTpl, 20, 1455, 41)
	s, repo, _ := newWeaponCase(t, 300000, domainmw.StoneStageEigh, 25, weapon)
	if res, _, err := s.StageMagicWeapon(context.Background(), 1, weaponID, stoneID); err != nil || res.Success || repo.items[stoneID].StackCount != 25 {
		t.Fatalf("result %+v, err %v", res, err)
	}
}

func TestResetTakesSpiritAndStaysWithinRankSeven(t *testing.T) {
	weapon := mainWeapon(weaponID, weaponTpl, 5, 500, 14)
	s, _, char := newWeaponCase(t, 40000, domainmw.StoneProp, 10, weapon)
	res, err := s.MagicWeaponResetProp(context.Background(), 1, weaponID, stoneID)
	if err != nil || char.Spirituality != "0" || res.StoneRemaining != 5 {
		t.Fatalf("result %+v, spirit %s, err %v", res, char.Spirituality, err)
	}
	if p := res.Preview; p.NewMainPropNum1 < 485 || p.NewMainPropNum1 > 1456 || p.NewMainPropNum2 < 13 || p.NewMainPropNum2 > 41 {
		t.Fatalf("rolled %+v", p)
	}
	if _, err := s.MagicWeaponResetProp(context.Background(), 1, weaponID, stoneID); err == nil {
		t.Fatal("a reset without spirit points went through")
	}
}

func TestTransferNeedsTheSameWeaponAndSpirit(t *testing.T) {
	ctx := context.Background()
	s, repo, char := newWeaponCase(t, 40000, domainmw.StoneTrans, 1, mainWeapon(weaponID, weaponTpl, 1, 1400, 40), mainWeapon(otherID, otherTpl, 7, 500, 14))
	if res, _, _, _, err := s.TransMagicWeapon(ctx, 1, weaponID, otherID, stoneID); err != nil || res.Success {
		t.Fatalf("another kind of weapon: %+v, %v", res, err)
	}
	target := mainWeapon(otherID, weaponTpl, 7, 500, 14)
	repo.items[otherID] = target
	res, _, _, _, err := s.TransMagicWeapon(ctx, 1, weaponID, otherID, stoneID)
	if err != nil || !res.Success || numbers(target) != [2]float64{1400, 40} || target.StarLevel != 7 || char.Spirituality != "0" {
		t.Fatalf("result %+v, target %+v, spirit %s, err %v", res, target, char.Spirituality, err)
	}
	if _, kept := repo.items[weaponID]; kept {
		t.Fatal("the first weapon is still there")
	}
}

func TestResolveReturnsSpiritAndAStone(t *testing.T) {
	s, repo, char := newWeaponCase(t, 0, domainmw.StoneRepair, 1, mainWeapon(weaponID, weaponTpl, 2, 800, 20))
	res, stone, _, _, err := s.ResolveMagicWeapon(context.Background(), 1, weaponID)
	if err != nil || !res.Success || stone == nil || char.Spirituality != "476800" {
		t.Fatalf("result %+v, stone %v, spirit %s, err %v", res, stone, char.Spirituality, err)
	}
	if _, kept := repo.items[weaponID]; kept {
		t.Fatal("the weapon is still there")
	}
	if _, _, _, _, err := s.ResolveMagicWeapon(context.Background(), 1, stoneID); err == nil {
		t.Fatal("a stone was dismantled as a weapon")
	}
}

func TestSkillResetDrawsFromThePoolOfItsPosition(t *testing.T) {
	weapon := mainWeapon(weaponID, weaponTpl, 5, 800, 20)
	domainmw.SetTSlot(weapon, 2, 4764)
	s, repo, _ := newWeaponCase(t, 0, domainmw.StoneSkill, 2, weapon)
	for _, position := range []int{1, 3, 5} {
		if _, _, err := s.ResetMagicWeaponSkill(context.Background(), 1, weaponID, stoneID, position); err == nil || repo.items[stoneID].StackCount != 2 {
			t.Fatalf("position %d without a growing skill went through", position)
		}
	}
	res, _, err := s.ResetMagicWeaponSkill(context.Background(), 1, weaponID, stoneID, 2)
	if err != nil || res.NewSkillID != 4777 || domainmw.TSlotValue(weapon, 2) != 4777 || res.StoneRemaining != 1 {
		t.Fatalf("result %+v, err %v", res, err)
	}
}

func TestResolveTurnsAStackOfBagsIntoStones(t *testing.T) {
	s, repo, _ := newWeaponCase(t, 0, 4906, 7)
	res, stone, old, _, err := s.ResolveMagicWeapon(context.Background(), 1, stoneID)
	if err != nil || !res.Success || res.StackNum != 7 || stone.TemplateID != domainmw.StoneRepair || stone.StackCount != 7 || old.ID != stoneID {
		t.Fatalf("result %+v, stone %+v, err %v", res, stone, err)
	}
	if _, kept := repo.items[stoneID]; kept {
		t.Fatal("the bags are still there")
	}
}

func TestBagsComeBackWhenTheStonesCannotBeAdded(t *testing.T) {
	s, repo, _ := newWeaponCase(t, 0, 4906, 7)
	repo.refuse = domainmw.StoneRepair
	_, returned, old, _, err := s.ResolveMagicWeapon(context.Background(), 1, stoneID)
	if err == nil || returned == nil || old == nil || old.ID != stoneID || len(repo.items) != 1 {
		t.Fatalf("returned %+v, old %+v, err %v, items %d", returned, old, err, len(repo.items))
	}
	if kept := repo.items[returned.ID]; kept == nil || kept.TemplateID != 4906 || kept.StackCount != 7 {
		t.Fatalf("the bags are lost: %+v", kept)
	}
}

func TestAcceptedResetReportsTheNewNumbers(t *testing.T) {
	weapon := mainWeapon(weaponID, weaponTpl, 1, 800, 20)
	s, _, _ := newWeaponCase(t, 0, domainmw.StoneRepair, 1, weapon)
	s.pendingReset[1] = &PendingPropReset{ItemID: weaponID, NewMainPropNum1: 900, NewMainPropNum2: 30}
	res, it, err := s.ApplyMWResetProp(context.Background(), 1)
	if err != nil || res.MainPropNum1 != 900 || res.MainPropNum2 != 30 || numbers(it) != [2]float64{900, 30} {
		t.Fatalf("result %+v, err %v", res, err)
	}
}
