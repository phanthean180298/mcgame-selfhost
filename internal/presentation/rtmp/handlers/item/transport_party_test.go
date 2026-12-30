// Any Tiêu Diêu Phù carries one player or the whole party. The leader pays once, a Cao Cấp one is never asked for,
// and one that is still held goes last.
package item

import (
	"context"
	"encoding/json"
	"strconv"
	"testing"

	appchar "mcgame-server/internal/application/character"
	appgroup "mcgame-server/internal/application/group"
	appscene "mcgame-server/internal/application/scene"
	domainchar "mcgame-server/internal/domain/character"
	domaingroup "mcgame-server/internal/domain/group"
	domainitem "mcgame-server/internal/domain/item"
	"mcgame-server/internal/gamedata/models"
	infrartmp "mcgame-server/internal/infrastructure/rtmp"
)

const (
	flightFrom = 3
	flightTo   = 5
	flightShut = 6
)

type flightCharacterRepo struct {
	itemTestCharacterRepo
	chars map[int64]*domainchar.Character
}

func (r *flightCharacterRepo) FindByID(_ context.Context, id int64) (*domainchar.Character, error) {
	return r.chars[id], nil
}

func (r *flightCharacterRepo) UpdatePosition(_ context.Context, id int64, pos domainchar.Position) error {
	r.chars[id].MapID = pos.MapID
	return nil
}

type flightGroupRepo struct {
	domaingroup.Repository
	group *domaingroup.Group
}

func (r *flightGroupRepo) FindByMember(_ context.Context, charID int64) (*domaingroup.Group, error) {
	for _, member := range r.group.Members {
		if member.CharID == charID {
			return r.group, nil
		}
	}
	return nil, nil
}

type flight struct {
	handler *Handler
	ctx     *infrartmp.RPCContext
	items   *itemTestRepo
	chars   map[int64]*domainchar.Character
	left    []int64
}

func newFlight(t *testing.T, flyer int64, gold int64, charms ...int) *flight {
	t.Helper()
	items := newItemTestRepo()
	for slot, template := range charms {
		charm := domainitem.NewItem(flyer, template, domainitem.ItemTypeConsumable, domainitem.SlotTypeBag, slot)
		charm.StackCount = 2
		if err := items.Create(context.Background(), charm); err != nil {
			t.Fatal(err)
		}
	}
	f := &flight{items: items, chars: map[int64]*domainchar.Character{}}
	for id := int64(1); id <= 3; id++ {
		f.chars[id] = &domainchar.Character{ID: id, MapID: flightFrom, Gold: gold, SelectedGoldType: 4}
	}
	f.handler, f.ctx = buildItemTestHandlerWithRepo(t, f.chars[flyer], items)
	h := f.handler

	var maps []json.RawMessage
	for id, flies := range map[int64]float64{flightFrom: 1, flightTo: 1, flightShut: 0} {
		raw, err := json.Marshal(models.MapTemplate{ID: id, T: flies})
		if err != nil {
			t.Fatal(err)
		}
		maps = append(maps, raw)
	}
	if err := h.gameData.GetCache().LoadTable(models.TableMap, maps); err != nil {
		t.Fatal(err)
	}

	repo := &flightCharacterRepo{chars: f.chars}
	h.charService = appchar.NewService(repo, h.logger)
	h.sceneService = appscene.NewService(repo, nil, nil, nil, h.logger)
	h.sceneManager = infrartmp.NewSceneManager()
	h.groupPersonalLeave = func(_ context.Context, id int64) { f.left = append(f.left, id) }
	h.SetGroupService(appgroup.NewService(&flightGroupRepo{group: &domaingroup.Group{
		ID: 1, LeaderID: 1, Members: []domaingroup.Member{{CharID: 1, IsLeader: true}, {CharID: 2}},
	}}))
	lines := map[string]*infrartmp.Connection{}
	for id := range f.chars {
		conn := infrartmp.NewConnection(uint32(id), &itemStubNetConn{}, nil, h.logger)
		conn.SetSceneInfo(flightFrom, id)
		lines[strconv.FormatInt(id, 10)] = conn
	}
	h.lookupConnFn = func(id string) *infrartmp.Connection { return lines[id] }
	f.ctx.Connection = lines[f.ctx.CharacterID]
	return f
}

func (f *flight) stacks() map[int]int {
	stacks := map[int]int{}
	for _, it := range f.items.items {
		stacks[it.TemplateID] = it.StackCount
	}
	return stacks
}

func (f *flight) expectMaps(t *testing.T, one, two, three int) {
	t.Helper()
	if f.chars[1].MapID != one || f.chars[2].MapID != two || f.chars[3].MapID != three {
		t.Fatalf("maps %d %d %d, want %d %d %d", f.chars[1].MapID, f.chars[2].MapID, f.chars[3].MapID, one, two, three)
	}
}

func TestPlainCharmCarriesOnePlayer(t *testing.T) {
	f := newFlight(t, 3, 100, itemTransportSenior, itemTransportRegular)
	if _, err := f.handler.UseTransport(f.ctx, []interface{}{float64(flightTo), true}); err != nil {
		t.Fatal(err)
	}
	f.expectMaps(t, flightFrom, flightFrom, flightTo)
	if got := f.stacks(); got[itemTransportRegular] != 1 || got[itemTransportSenior] != 2 {
		t.Fatalf("charms left: %v", got)
	}
}

func TestPlainCharmCarriesTheWholeParty(t *testing.T) {
	f := newFlight(t, 1, 100, itemTransportSenior, itemTransportRegular)
	if _, err := f.handler.UseTransportGroup(f.ctx, []interface{}{float64(flightTo)}); err != nil {
		t.Fatal(err)
	}
	f.expectMaps(t, flightTo, flightTo, flightFrom)
	if got := f.stacks(); got[itemTransportRegular] != 1 || got[itemTransportSenior] != 2 {
		t.Fatalf("charms left: %v", got)
	}
	if len(f.left) != 0 || f.chars[1].Gold != 100 {
		t.Fatalf("left the party: %v, gold %d", f.left, f.chars[1].Gold)
	}
}

func TestHeldSeniorCharmStillCarriesTheParty(t *testing.T) {
	f := newFlight(t, 1, 0, itemTransportSenior)
	if _, err := f.handler.UseTransportGroup(f.ctx, []interface{}{float64(flightTo)}); err != nil {
		t.Fatal(err)
	}
	f.expectMaps(t, flightTo, flightTo, flightFrom)
	if got := f.stacks(); got[itemTransportSenior] != 1 {
		t.Fatalf("charms left: %v", got)
	}
}

func TestPartyWithoutCharmPaysThePlainPrice(t *testing.T) {
	for _, call := range []string{"useTransportGroup", "useItemGold"} {
		t.Run(call, func(t *testing.T) {
			f := newFlight(t, 1, transportGoldCost)
			var err error
			if call == "useItemGold" {
				_, err = f.handler.UseItemGold(f.ctx, []interface{}{map[string]interface{}{"tid": float64(itemTransportSenior), "mid": float64(flightTo)}})
			} else {
				_, err = f.handler.UseTransportGroup(f.ctx, []interface{}{float64(flightTo)})
			}
			if err != nil {
				t.Fatal(err)
			}
			f.expectMaps(t, flightTo, flightTo, flightFrom)
			if f.chars[1].Gold != 0 || f.chars[2].Gold != transportGoldCost {
				t.Fatalf("gold %d and %d", f.chars[1].Gold, f.chars[2].Gold)
			}
		})
	}
}

func TestMapClosedToFlightTakesNothing(t *testing.T) {
	f := newFlight(t, 1, 100, itemTransportRegular)
	if _, err := f.handler.UseTransportGroup(f.ctx, []interface{}{float64(flightShut)}); err != nil {
		t.Fatal(err)
	}
	f.expectMaps(t, flightFrom, flightFrom, flightFrom)
	if got := f.stacks(); got[itemTransportRegular] != 2 {
		t.Fatalf("charms left: %v", got)
	}
}
