// Every pet pill of the original item table, put through the call its button makes: what it does to the pet,
// what it costs, and when it is refused without being used up.
package item

import (
	"encoding/json"
	"math"
	"testing"

	apppet "mcgame-server/internal/application/pet"
	domainchar "mcgame-server/internal/domain/character"
	domainitem "mcgame-server/internal/domain/item"
	domainpet "mcgame-server/internal/domain/pet"
	"mcgame-server/internal/gamedata/models"
	infrartmp "mcgame-server/internal/infrastructure/rtmp"

	"go.uber.org/zap/zaptest"
)

type pillSpec struct {
	name        string
	kind, power int
}

var originalPills = map[int64]pillSpec{
	1651: {"Phi Điểu", pillStar, 2}, 274: {"Bách Luyện", pillStar, 5}, 280: {"Liệt Hỏa", pillStar, 6},
	281: {"Băng Thú", pillStar, 7}, 282: {"Tinh Quái", pillStar, 8}, 404: {"Nhiên Thiêu", pillStar, 9},
	405: {"Long Tâm", pillStar, 10}, 406: {"Tinh Thụ", pillStar, 11}, 407: {"Tử Cầm", pillStar, 12}, 408: {"Huyền Thú", pillStar, 13},
	2245: {"Phụng Hoàng", pillStarClear, 1}, 2276: {"Chúc Phúc", pillBlessing, 1}, 3014: {"Tinh Linh", 8, 1},
	1526: {"Quy Nguyên (Thần Thú)", pillPoints, 1}, 1870: {"Phẩm Chất Hồi Đơn", pillGrowth, 1},
}

type pillBench struct {
	handler *Handler
	ctx     *infrartmp.RPCContext
	items   *itemTestRepo
	pets    *recoverPetTestRepo
	sent    callbackRecorder
}

func (b pillBench) left(id int64) int {
	if it := b.items.items[id]; it != nil {
		return it.StackCount
	}
	return 0
}

func newPillBench(t *testing.T, pets []*domainpet.Pet, stacks map[int64]int, bound bool) pillBench {
	t.Helper()
	templates, items := []json.RawMessage{}, []*domainitem.Item{}
	for id, spec := range originalPills {
		raw, err := json.Marshal(models.ItemTemplateTemplate{ID: id, Type: workshopItemType, PropType: float64(spec.kind), ProplNum: float64(spec.power), StackMax: 1000})
		if err != nil {
			t.Fatal(err)
		}
		templates = append(templates, raw)
		if stacks[id] > 0 {
			items = append(items, &domainitem.Item{ID: id, CharacterID: 1, TemplateID: int(id), StackCount: stacks[id], SlotIndex: len(items), SlotType: domainitem.SlotTypeBag, IsBound: bound})
		}
	}
	bench := pillBench{items: newItemTestRepo(items...), pets: newRecoverPetTestRepo(pets...), sent: callbackRecorder{methods: map[string]int{}}}
	bench.handler, bench.ctx = buildItemTestHandlerWithRepo(t, &domainchar.Character{ID: 1}, bench.items)
	if err := bench.handler.gameData.GetCache().LoadTable(models.TableItemTemplate, templates); err != nil {
		t.Fatal(err)
	}
	bench.ctx.Connection.SetTransport(bench.sent)
	bench.handler.SetPetService(apppet.NewService(bench.pets, zaptest.NewLogger(t)))
	return bench
}

func TestStarPills_AddTheirOriginalGrowth(t *testing.T) {
	for id, spec := range originalPills {
		if spec.kind != pillStar {
			continue
		}
		t.Run(spec.name, func(t *testing.T) {
			b := newPillBench(t, []*domainpet.Pet{fusionPet(1, true)}, map[int64]int{id: 3}, true)
			answer, err := b.handler.starPet(b.ctx, []interface{}{1.0, float64(id), nil})
			if err != nil {
				t.Fatal(err)
			}
			fields, _ := answer.(map[string]interface{})
			p, want := b.pets.pets[1], float64(spec.power)/100
			if fields["flag"] != true || p.UpgradeNum != 1 || math.Abs(p.GrowRateAdd-want) > 1e-9 || b.left(id) != 2 {
				t.Fatalf("answer %v, stars %d, growth +%v (want +%v), pills left %d", fields, p.UpgradeNum, p.GrowRateAdd, want, b.left(id))
			}
			if b.sent.methods["onRefreshPetProp"] != 1 {
				t.Fatalf("new stats not sent: %v", b.sent.methods)
			}
		})
	}
}

func TestBlessingPill_KeepsStarsOnFailure(t *testing.T) {
	for _, blessed := range []bool{true, false} {
		won, lost := false, false
		for range 400 {
			p := fusionPet(1, true)
			p.UpgradeNum, p.GrowRateAdd = 8, 0.4
			b := newPillBench(t, []*domainpet.Pet{p}, map[int64]int{274: 1, 2276: 1}, true)
			args := []interface{}{1.0, 274.0, nil}
			if blessed {
				args[2] = 2276.0
			}
			answer, err := b.handler.starPet(b.ctx, args)
			if err != nil {
				t.Fatal(err)
			}
			want := 0
			if answer.(map[string]interface{})["flag"] == true {
				won, want = true, 9
			} else if lost = true; blessed {
				want = 8
			}
			if got := b.pets.pets[1].UpgradeNum; got != want || b.left(274) != 0 || (b.left(2276) == 0) != blessed {
				t.Fatalf("blessed %v: stars %d want %d, pills %d and %d", blessed, got, want, b.left(274), b.left(2276))
			}
			if won && lost {
				break
			}
		}
		if !won || !lost {
			t.Fatalf("blessed %v: only one outcome seen", blessed)
		}
	}
}

func TestPills_RefusedWithoutBeingUsed(t *testing.T) {
	full := fusionPet(1, true)
	full.UpgradeNum = domainpet.MaxPetStars
	for _, tc := range []struct {
		name string
		pet  *domainpet.Pet
		pill int64
		call func(*Handler) infrartmp.HandlerFunc
	}{
		{"locked pill, free pet", fusionPet(1, false), 274, func(h *Handler) infrartmp.HandlerFunc { return h.starPet }},
		{"pet at twelve stars", full, 274, func(h *Handler) infrartmp.HandlerFunc { return h.starPet }},
		{"blessing in the pill slot", fusionPet(1, true), 2276, func(h *Handler) infrartmp.HandlerFunc { return h.starPet }},
		{"clearing a pet without stars", fusionPet(1, true), 2245, func(h *Handler) infrartmp.HandlerFunc { return h.clearPetStars }},
		{"point reset of a common pet", fusionPet(1, true), 1526, func(h *Handler) infrartmp.HandlerFunc { return h.resetPetPoints }},
		{"point reset with no point given out", divinePillPet(0), 1526, func(h *Handler) infrartmp.HandlerFunc { return h.resetPetPoints }},
		{"growth wash of a free pet", fusionPet(1, false), 1870, func(h *Handler) infrartmp.HandlerFunc { return h.washPetGrowth }},
	} {
		t.Run(tc.name, func(t *testing.T) {
			b := newPillBench(t, []*domainpet.Pet{tc.pet}, map[int64]int{tc.pill: 1}, true)
			answer, err := tc.call(b.handler)(b.ctx, []interface{}{1.0, float64(tc.pill), nil})
			if err != nil {
				t.Fatal(err)
			}
			fields, _ := answer.(map[string]interface{})
			if b.left(tc.pill) != 1 || fields["flag"] == true || fields["f"] == true {
				t.Fatalf("pills left %d, answer %v", b.left(tc.pill), answer)
			}
		})
	}
}

func divinePillPet(given int) *domainpet.Pet {
	p := fusionPet(1, true)
	p.CreatureData = map[string]interface{}{"classIds": "10"}
	p.AptStrengthEx, p.DistributedAttrPoints = given, given
	return p
}

func TestClearAndResetPills(t *testing.T) {
	starred := fusionPet(1, true)
	starred.UpgradeNum, starred.GrowRateAdd = 9, 0.45
	b := newPillBench(t, []*domainpet.Pet{starred}, map[int64]int{2245: 1}, true)
	if _, err := b.handler.clearPetStars(b.ctx, []interface{}{1.0, 2245.0}); err != nil {
		t.Fatal(err)
	}
	if p := b.pets.pets[1]; p.UpgradeNum != 0 || p.GrowRateAdd != 0 || b.left(2245) != 0 {
		t.Fatalf("stars %d, growth +%v, pills %d", p.UpgradeNum, p.GrowRateAdd, b.left(2245))
	}

	b = newPillBench(t, []*domainpet.Pet{divinePillPet(12)}, map[int64]int{1526: 1}, true)
	if _, err := b.handler.resetPetPoints(b.ctx, []interface{}{1.0, 1526.0}); err != nil {
		t.Fatal(err)
	}
	if p := b.pets.pets[1]; p.AttrPoints != 12 || p.AptStrengthEx != 0 || b.left(1526) != 0 {
		t.Fatalf("free points %d, given %d, pills %d", p.AttrPoints, p.AptStrengthEx, b.left(1526))
	}
}

func TestGrowthPill_StaysInItsColour(t *testing.T) {
	for range 200 {
		p := fusionPet(1, true)
		color := p.Color()
		b := newPillBench(t, []*domainpet.Pet{p}, map[int64]int{1870: 1}, true)
		if _, err := b.handler.washPetGrowth(b.ctx, []interface{}{1.0, 1870.0}); err != nil {
			t.Fatal(err)
		}
		if got := b.pets.pets[1]; got.Color() != color || got.GrowRate < purpleGrowRate || b.left(1870) != 0 {
			t.Fatalf("growth %v, colour %d want %d, pills %d", got.GrowRate, got.Color(), color, b.left(1870))
		}
	}
}

func TestSpiritPill_SeniorFusionPrice(t *testing.T) {
	for _, tc := range []struct {
		name      string
		growth    float64
		materials int
		price     int
	}{{"blue, four", 1.5, 4, 1}, {"blue, ten", 1.5, 10, 1}, {"purple, four", purpleGrowRate, 4, 8}, {"purple, sixteen", purpleGrowRate, 16, 32}} {
		for _, short := range []int{0, 1} {
			pets, ids := []*domainpet.Pet{}, []interface{}{}
			for id := int64(1); id <= int64(tc.materials)+1; id++ {
				p := fusionPet(id, true)
				p.GrowRate = tc.growth
				pets, ids = append(pets, p), append(ids, float64(id))
			}
			b := newPillBench(t, pets, map[int64]int{3014: tc.price - short}, true)
			if _, err := b.handler.fusePetsSenior(b.ctx, []interface{}{ids}); err != nil {
				t.Fatal(err)
			}
			wantPets, wantPills := 1, 0
			if short > 0 {
				wantPets, wantPills = len(ids), tc.price-short
			}
			if len(b.pets.pets) != wantPets || b.left(3014) != wantPills {
				t.Fatalf("%s, short %d: pets %d want %d, pills %d want %d", tc.name, short, len(b.pets.pets), wantPets, b.left(3014), wantPills)
			}
		}
	}
}
