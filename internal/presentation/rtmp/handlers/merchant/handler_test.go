// The first finder gets one prize and pays once; a failed prize costs nothing and leaves the merchant there.
package merchant

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"slices"
	"testing"
	"time"

	"mcgame-server/internal/application/merchants"
	"mcgame-server/internal/domain/character"
	"mcgame-server/internal/domain/grant"
	domainitem "mcgame-server/internal/domain/item"
	"mcgame-server/internal/domain/npcplan"
	domainpet "mcgame-server/internal/domain/pet"
	"mcgame-server/internal/domain/rewardbook"
	"mcgame-server/internal/gamedata"
	"mcgame-server/internal/gamedata/models"
	"mcgame-server/internal/infrastructure/rtmp"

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
	out      bool
	gold     int64
	storeErr error
	grantErr error
	finds    []merchants.Find
	items    []int
	pets     []int
	quality  float64
	news     int
}

func (w *world) Take(int, time.Time) (string, func(), bool) {
	if !w.out {
		return "", nil, false
	}
	w.out = false
	return "62-1", func() { w.out = true }, true
}
func (w *world) FindByID(context.Context, int64) (*character.Character, error) {
	return &character.Character{ID: 1, Name: "An", Gold: w.gold}, nil
}
func (w *world) BuildGrantItems(id int, _ domainitem.ItemType, count int, bound bool) ([]*domainitem.Item, error) {
	if count != 1 || !bound {
		return nil, errors.New("one bound item was expected")
	}
	return []*domainitem.Item{{TemplateID: id}}, nil
}
func (w *world) OnItemsGranted(context.Context, int64, []*domainitem.Item)  {}
func (w *world) BuildClientItemDTO(*domainitem.Item) map[string]interface{} { return nil }
func (w *world) BuildPet(ctx context.Context, _ int64, id int, growth float64) (*domainpet.Pet, error) {
	if !domainpet.SourceLocked(ctx) {
		return nil, errors.New("the pet would not be locked")
	}
	w.quality = growth
	return &domainpet.Pet{TemplateID: id, Name: "Pet"}, nil
}
func (w *world) FindMerchant(_ context.Context, find merchants.Find, _ []*domainitem.Item, _ *domainpet.Pet) error {
	w.finds = append(w.finds, find)
	return w.storeErr
}
func (w *world) Grant(ctx context.Context, assets grant.Assets, store grant.StoreFunc) (*grant.Outcome, error) {
	if w.grantErr != nil {
		return nil, w.grantErr
	}
	if w.gold < assets.CostGold {
		return nil, grant.ErrTooPoor
	}
	if err := store(ctx, assets.Items); err != nil {
		return nil, err
	}
	w.gold -= assets.CostGold
	for _, it := range assets.Items {
		w.items = append(w.items, it.TemplateID)
	}
	if assets.Pet != nil {
		w.pets = append(w.pets, assets.Pet.TemplateID)
	}
	return &grant.Outcome{Items: assets.Items, Pet: assets.Pet, Gold: w.gold}, nil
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
	for _, row := range slices.Concat(fixedItems.Rows(), robItems.Rows(), extraBooks.Rows()) {
		items = append(items, map[string]interface{}{"id": row.Int("item"), "name": "x"})
	}
	load(models.TableItemTemplate, items...)
	conn := rtmp.NewConnection(1, nil, nil, zap.NewNop())
	conn.SetTransport(silent{})
	conn.SetSceneInfo(23, 1)
	return NewHandler(w, w, w, w, w, w, manager, w, zap.NewNop()), &rtmp.RPCContext{Context: context.Background(), CharacterID: "1", Connection: conn}
}

func TestChoose_OnePrizeAndOnePayment(t *testing.T) {
	for choice, price := range map[string]int64{"greet": 0, "rob": 0, "pet": 200, "book": 80} {
		setExtraBook(t, 0)
		w := &world{out: true, gold: 1000}
		h, ctx := meet(t, w)
		for range 3 {
			if handled, err := h.ChooseMerchant(ctx, 1, fmt.Sprintf("merchant_%s_62_%d", choice, price)); !handled || err != nil {
				t.Fatal(handled, err)
			}
		}
		if len(w.items)+len(w.pets) != 1 || w.gold != 1000-price || w.news != 1 || w.out ||
			len(w.finds) != 1 || w.finds[0] != (merchants.Find{Reference: "62-1", CharacterID: 1, NPCID: 62, Choice: choice, Gold: price}) {
			t.Errorf("%s: %+v", choice, w)
		}
	}
}

func setExtraBook(t *testing.T, percent float64) {
	t.Helper()
	t.Cleanup(func() { _ = rewardbook.Apply(nil) })
	err := rewardbook.Apply(map[string][]rewardbook.Row{"merchant_rules": {{"pet_price": 200, "book_price": 80, "at_once": 5, "wait": 30, "stay": 0, "extra_book": percent}}})
	if err != nil {
		t.Fatal(err)
	}
}

func TestBook_OneInTenBringsAnIntermediateBook(t *testing.T) {
	const rolls = 1000
	extra := 0
	for roll := range rolls {
		if id := drawExtraBook((float64(roll) + 0.5) / rolls); id != 0 {
			extra++
			if id < 1386 || id > 1396 {
				t.Fatalf("book %d", id)
			}
		}
	}
	if extra != rolls/10 || len(extraBooks.Rows()) != 11 {
		t.Fatalf("%d of %d, %d books", extra, rolls, len(extraBooks.Rows()))
	}
	setExtraBook(t, 100)
	for choice, want := range map[string]int{"book": 2, "greet": 1, "rob": 1} {
		w := &world{out: true, gold: 80}
		h, ctx := meet(t, w)
		_, _ = h.ChooseMerchant(ctx, 1, fmt.Sprintf("merchant_%s_62_%d", choice, map[string]int{"book": 80}[choice]))
		if len(w.items) != want || choice == "book" && (w.items[0] != 1370 || w.items[1] < 1386 || w.gold != 0) {
			t.Fatalf("%s: %+v", choice, w)
		}
	}
}

func TestChoose_FailureCostsNothing(t *testing.T) {
	for name, w := range map[string]*world{
		"no gold":  {out: true, gold: 199},
		"not paid": {out: true, gold: 1000, storeErr: errors.New("db")},
		"bag full": {out: true, gold: 1000, grantErr: grant.ErrBagFull},
		"no place": {out: true, gold: 1000, grantErr: grant.ErrPetsFull},
	} {
		before := w.gold
		h, ctx := meet(t, w)
		if _, err := h.ChooseMerchant(ctx, 1, "merchant_pet_62_200"); err != nil {
			t.Fatal(err)
		}
		if w.gold != before || len(w.pets) != 0 || !w.out || w.news != 0 {
			t.Errorf("%s: %+v", name, w)
		}
	}
}

func TestChoose_AMerchantWhoAlreadyPaidStaysAway(t *testing.T) {
	w := &world{out: true, gold: 1000, storeErr: merchants.ErrFound}
	h, ctx := meet(t, w)
	if _, err := h.ChooseMerchant(ctx, 1, "merchant_pet_62_200"); err != nil {
		t.Fatal(err)
	}
	if w.out || w.gold != 1000 || len(w.pets) != 0 || w.news != 0 {
		t.Fatalf("%+v", w)
	}
}

func TestChoose_OnlyBesideAShownMerchant(t *testing.T) {
	w := &world{out: true, gold: 1000}
	h, ctx := meet(t, w)
	ctx.Connection.SetSceneInfo(9, 1)
	_, _ = h.ChooseMerchant(ctx, 1, "merchant_greet_62_0")
	ctx.Connection.SetSceneInfo(23, 1)
	npcplan.Reset()
	_, _ = h.ChooseMerchant(ctx, 1, "merchant_greet_62_0")
	for _, wrong := range []string{"merchant_greet_411_0", "merchant_all_62_0", "merchant_greet_62", "merchant_greet_62_x", "merchant_greet__0", "merchant_"} {
		if _, err := h.ChooseMerchant(ctx, 1, wrong); err == nil {
			t.Errorf("%s was taken", wrong)
		}
	}
	if handled, _ := h.ChooseMerchant(ctx, 1, "team_event_x"); handled || len(w.items) != 0 || !w.out {
		t.Fatalf("%+v", w)
	}
}

func TestDraw_FollowsTheShares(t *testing.T) {
	const rolls = 10_000
	count := make([]int, 4)
	for roll := range rolls {
		count[draw(petColours.Rows(), (float64(roll)+0.5)/rolls)]++
	}
	if count[0] != 7680 || count[1] != 2000 || count[2] != 300 || count[3] != 20 {
		t.Fatalf("%v", count)
	}
	for at, colour := range colours {
		for _, growth := range []float64{growthFields[at].Low, petGrowth.Row(0)[colour], growthFields[at].High} {
			if got := domainpet.ColorByGrowRate(growth); got != at+1 {
				t.Errorf("%s of growth %v has colour %d", colour, growth, got)
			}
		}
	}
	none := []rewardbook.Row{{"share": 0}, {"share": 0}}
	if draw(nil, 0.5) != -1 || draw(none, 0.5) != -1 || draw([]rewardbook.Row{{"share": 0}, {"share": 1}, {"share": 0}}, 0.999999) != 1 {
		t.Fatal("a share of 0 was drawn")
	}
}

func TestPets_AsPhanChose(t *testing.T) {
	share := map[int]float64{}
	for _, row := range petKinds.Rows() {
		share[row.Int("pet")] = row["share"]
	}
	for _, id := range []int{19, 20, 91, 363, 364, 365, 366, 367, 953, 2246, 2273, 2278, 2279, 2280, 2281, 2282, 2290, 2291, 2292, 2293} {
		if share[id] != 0 {
			t.Errorf("pet %d is in the list", id)
		}
	}
	for _, id := range []int{735, 776, 876, 1151, 1672, 2145} {
		if share[id]*2 != share[486] {
			t.Errorf("pet %d has the share %v", id, share[id])
		}
	}
	if share[2277] != share[486] {
		t.Errorf("Long Tiểu Thanh has the share %v", share[2277])
	}
	if len(share) != 24 || len(petKinds.Rows()) != 24 {
		t.Errorf("%d pets", len(share))
	}
}

func TestRob_ResistanceStonesAreRarer(t *testing.T) {
	share := map[int]float64{}
	for _, row := range robItems.Rows() {
		share[row.Int("item")] = row["share"]
	}
	for _, id := range []int{74, 75, 76, 77, 78, 79, 80, 2253} {
		if share[id]*10 != share[14]*3 {
			t.Errorf("stone %d has the share %v", id, share[id])
		}
	}
	if len(share) != 27 {
		t.Errorf("%d items", len(share))
	}
}

func TestChoose_FollowsTheDashboardAtOnce(t *testing.T) {
	t.Cleanup(func() { _ = rewardbook.Apply(nil) })
	w := &world{out: true, gold: 1000}
	h, ctx := meet(t, w)
	err := rewardbook.Apply(map[string][]rewardbook.Row{
		"merchant_rules":   {{"pet_price": 300, "book_price": 80, "at_once": 7, "wait": 10, "stay": 20, "extra_book": 0}},
		"merchant_pets":    {{"pet": 447, "share": 1}},
		"merchant_colours": {{"share": 0}, {"share": 0}, {"share": 0}, {"share": 1}},
	})
	if err != nil {
		t.Fatal(err)
	}
	if got := Limits(); got != (merchants.Limits{AtOnce: 7, Wait: 10 * time.Minute, Stay: 20 * time.Minute}) {
		t.Fatal(got)
	}
	_, _ = h.ChooseMerchant(ctx, 1, "merchant_pet_62_200")
	if w.gold != 1000 || !w.out {
		t.Fatalf("sold at a price the player did not see: %+v", w)
	}
	_, _ = h.ChooseMerchant(ctx, 1, "merchant_pet_62_300")
	if w.gold != 700 || len(w.pets) != 1 || w.pets[0] != 447 || w.quality != 2.5 {
		t.Fatalf("%+v", w)
	}
	_ = rewardbook.Apply(map[string][]rewardbook.Row{"merchant_pets": {}})
	w.out = true
	_, _ = h.ChooseMerchant(ctx, 1, "merchant_pet_62_200")
	if w.gold != 700 || !w.out {
		t.Fatalf("an empty table took gold: %+v", w)
	}
}

func TestMerchants_StayAwayUntilApproved(t *testing.T) {
	npcplan.Reset()
	for _, id := range npcplan.Merchants() {
		if plan, _ := npcplan.Of(id); plan.Mode != npcplan.Off {
			t.Fatalf("merchant %d is open", id)
		}
	}
}
