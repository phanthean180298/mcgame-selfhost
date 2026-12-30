// The first finder gets one prize and pays once; a failed prize costs nothing and leaves the merchant there.
package merchant

import (
	"context"
	"encoding/json"
	"errors"
	"testing"
	"time"

	"mcgame-server/internal/domain/character"
	domainitem "mcgame-server/internal/domain/item"
	"mcgame-server/internal/domain/npcplan"
	domainpet "mcgame-server/internal/domain/pet"
	"mcgame-server/internal/gamedata"
	"mcgame-server/internal/gamedata/models"
	"mcgame-server/internal/infrastructure/rtmp"
	pkgerrors "mcgame-server/pkg/errors"

	"go.uber.org/zap"
)

type silent struct{}

func (silent) WriteCommand(context.Context, string, []interface{}) error     { return nil }
func (silent) WriteCommandSync(context.Context, string, []interface{}) error { return nil }
func (silent) WriteResult(context.Context, int64, interface{}) error         { return nil }
func (silent) WriteError(context.Context, int64, error) error                { return nil }
func (silent) Kind() string                                                  { return "test" }
func (silent) Close() error                                                  { return nil }

type world struct {
	out     bool
	gold    int64
	saveErr error
	giveErr error
	items   []int
	pets    []int
	quality int
	news    int
}

func (w *world) Take(int, time.Time) (func(), bool) {
	if !w.out {
		return nil, false
	}
	w.out = false
	return func() { w.out = true }, true
}
func (w *world) FindByID(context.Context, int64) (*character.Character, error) {
	return &character.Character{ID: 1, Name: "An", Gold: w.gold}, nil
}
func (w *world) Update(_ context.Context, char *character.Character) error {
	if w.saveErr != nil {
		return w.saveErr
	}
	w.gold = char.Gold
	return nil
}
func (w *world) AddItemWithBind(_ context.Context, _ int64, id int, _ domainitem.ItemType, _ int, bound bool) (*domainitem.Item, error) {
	if w.giveErr != nil || !bound {
		return nil, w.giveErr
	}
	w.items = append(w.items, id)
	return &domainitem.Item{TemplateID: id}, nil
}
func (w *world) BuildClientItemDTO(*domainitem.Item) map[string]interface{} { return nil }
func (w *world) ContractPetsWithQuality(_ context.Context, _ int64, ids []int, quality int) ([]*domainpet.Pet, error) {
	if w.giveErr != nil {
		return nil, w.giveErr
	}
	w.pets, w.quality = append(w.pets, ids...), quality
	return []*domainpet.Pet{{Name: "Pet"}}, nil
}
func (w *world) BroadcastToAll(string, interface{}) { w.news++ }

func meet(t *testing.T, w *world) (*Handler, *rtmp.RPCContext) {
	t.Helper()
	t.Cleanup(npcplan.Reset)
	npcplan.Set(map[int]npcplan.Plan{62: {Mode: npcplan.Always}})
	manager := gamedata.NewManager(nil, zap.NewNop())
	load := func(table string, rows ...interface{}) {
		raw := []json.RawMessage{}
		for _, row := range rows {
			text, err := json.Marshal(row)
			if err != nil {
				t.Fatal(err)
			}
			raw = append(raw, text)
		}
		if err := manager.GetCache().LoadTable(table, raw); err != nil {
			t.Fatal(err)
		}
	}
	load(models.TableNpc, &models.NpcTemplate{ID: 62, PosMapID: 23, Name: "Thương Nhân Thần Bí"})
	items := []interface{}{}
	for _, id := range append([]int{supplyChest, passiveBook}, robItems...) {
		items = append(items, map[string]interface{}{"id": id, "name": "x"})
	}
	load(models.TableItemTemplate, items...)
	conn := rtmp.NewConnection(1, nil, nil, zap.NewNop())
	conn.SetTransport(silent{})
	conn.SetSceneInfo(23, 1)
	return NewHandler(w, w, w, w, manager, w, zap.NewNop()), &rtmp.RPCContext{Context: context.Background(), CharacterID: "1", Connection: conn}
}

func TestChoose_OnePrizeAndOnePayment(t *testing.T) {
	for choice, price := range map[string]int64{"greet": 0, "rob": 0, "pet": petPrice, "book": bookPrice} {
		w := &world{out: true, gold: 1000}
		h, ctx := meet(t, w)
		for range 3 {
			if handled, err := h.ChooseMerchant(ctx, 1, "merchant_"+choice+"_62"); !handled || err != nil {
				t.Fatal(handled, err)
			}
		}
		if len(w.items)+len(w.pets) != 1 || w.gold != 1000-price || w.news != 1 || w.out {
			t.Errorf("%s: %+v", choice, w)
		}
	}
}

func TestChoose_FailureCostsNothing(t *testing.T) {
	for name, w := range map[string]*world{
		"no gold":  {out: true, gold: 199},
		"not paid": {out: true, gold: 1000, saveErr: errors.New("db")},
		"bag full": {out: true, gold: 1000, giveErr: pkgerrors.ErrInventoryFull},
		"broken":   {out: true, gold: 1000, giveErr: errors.New("db")},
	} {
		before := w.gold
		h, ctx := meet(t, w)
		if _, err := h.ChooseMerchant(ctx, 1, "merchant_pet_62"); err != nil {
			t.Fatal(err)
		}
		if w.gold != before || len(w.pets) != 0 || !w.out || w.news != 0 {
			t.Errorf("%s: %+v", name, w)
		}
	}
}

func TestChoose_OnlyBesideAShownMerchant(t *testing.T) {
	w := &world{out: true, gold: 1000}
	h, ctx := meet(t, w)
	ctx.Connection.SetSceneInfo(9, 1)
	_, _ = h.ChooseMerchant(ctx, 1, "merchant_greet_62")
	ctx.Connection.SetSceneInfo(23, 1)
	npcplan.Reset()
	_, _ = h.ChooseMerchant(ctx, 1, "merchant_greet_62")
	for _, wrong := range []string{"merchant_greet_411", "merchant_all_62", "merchant_greet_", "merchant_"} {
		if _, err := h.ChooseMerchant(ctx, 1, wrong); err == nil {
			t.Errorf("%s was taken", wrong)
		}
	}
	if handled, _ := h.ChooseMerchant(ctx, 1, "team_event_x"); handled || len(w.items) != 0 || !w.out {
		t.Fatalf("%+v", w)
	}
}

func TestPetQuality_FollowsTheShares(t *testing.T) {
	count := map[int]int{}
	for roll := range oddsOfColour {
		count[domainpet.ColorByGrowRate(float64(petQuality(roll))/10)]++
	}
	if count[1] != 768 || count[2] != 200 || count[3] != 30 || count[4] != 2 {
		t.Fatalf("%v", count)
	}
}

func TestPets_NoneThatPhanLeftOut(t *testing.T) {
	seen := map[int]bool{}
	for _, id := range petKinds {
		seen[id] = true
	}
	for _, id := range []int{19, 20, 363, 364, 365, 366, 367, 2246, 2273, 2277, 2279, 2281, 2290} {
		if seen[id] {
			t.Errorf("pet %d is in the list", id)
		}
	}
	if len(seen) != 26 || len(petKinds) != 26 {
		t.Errorf("%d pets", len(seen))
	}
}

func TestMerchants_StayAwayUntilApproved(t *testing.T) {
	npcplan.Reset()
	for _, id := range npcplan.Merchants() {
		if npcplan.InUse(id) {
			t.Fatalf("merchant %d is open", id)
		}
	}
}
