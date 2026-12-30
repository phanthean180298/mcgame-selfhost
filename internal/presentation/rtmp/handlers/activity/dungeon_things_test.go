// Checks the things of a dungeon: a gate waits for its quest, only one of five doors leads on, a thing can be taken once and only
// while a quest asks for it and nobody guards it, and the way out is open to everybody.
package activity

import (
	"context"
	"net"
	"testing"
	"time"

	"mcgame-server/internal/application/autotask"
	"mcgame-server/internal/application/dungeon"
	domainchar "mcgame-server/internal/domain/character"
	domainquest "mcgame-server/internal/domain/quest"
	"mcgame-server/internal/infrastructure/rtmp"

	"go.uber.org/zap"
)

type fakeTravel struct{ movedTo int }

func (f *fakeTravel) MoveCharacter(_ *rtmp.RPCContext, _ int64, mapID, _, _ int) error {
	f.movedTo = mapID
	return nil
}
func (f *fakeTravel) NearPoint(*rtmp.RPCContext, int64, int, int) bool         { return true }
func (f *fakeTravel) NearWanderer(*rtmp.RPCContext, int64, int, int, int) bool { return true }
func (f *fakeTravel) SafePoint(int) (int, int)                                 { return 1, 1 }

type fakeDungeon struct {
	dungeonWalks
	walks   map[int]time.Time
	done    []int
	asks    bool
	hunts   bool
	taken   map[int]bool
	touched int
}

func (f *fakeDungeon) Walks(context.Context, int64, time.Duration) (map[int]time.Time, error) {
	return f.walks, nil
}
func (f *fakeDungeon) TakeWalkThing(_ context.Context, _ int64, _, thing int, _ time.Duration) (bool, error) {
	isFirst := !f.taken[thing]
	f.taken[thing] = true
	return isFirst, nil
}
func (f *fakeDungeon) GetCompletedQuestIDs(context.Context, int64) ([]int, error) { return f.done, nil }
func (f *fakeDungeon) DropActive(context.Context, int64, []int) ([]int, error)    { return nil, nil }
func (f *fakeDungeon) StillHunts(context.Context, int64, []int, map[int]bool) (bool, error) {
	return f.hunts, nil
}
func (f *fakeDungeon) StillAsks(context.Context, int64, []int, domainquest.ObjectiveType, int) (bool, error) {
	return f.asks, nil
}
func (f *fakeDungeon) CountTouched(context.Context, int64, int) error { f.touched++; return nil }

func thingFor(t *testing.T, gate, npc int) (dungeon.Plan, dungeon.Thing) {
	t.Helper()
	plan, _ := dungeon.AtGate(gate)
	for _, thing := range plan.Things() {
		if thing.NPC == npc {
			return plan, thing
		}
	}
	t.Fatalf("npc %d is not in %s", npc, plan.Name)
	return plan, dungeon.Thing{}
}

func TestDungeonThings(t *testing.T) {
	server, client := net.Pipe()
	defer server.Close()
	go func() {
		buffer := make([]byte, 4096)
		for {
			if _, err := client.Read(buffer); err != nil {
				return
			}
		}
	}()
	connection := rtmp.NewConnection(1, server, nil, zap.NewNop())
	ctx := &rtmp.RPCContext{Context: context.Background(), Connection: connection}
	player := &domainchar.Character{ID: 1}
	began := time.Date(2026, 12, 30, 12, 0, 0, 0, time.UTC)
	use := func(gate, npc int, state *fakeDungeon) (int, error) {
		plan, thing := thingFor(t, gate, npc)
		if thing.InData() {
			thing.Map = plan.Maps[0]
		}
		connection.SetSceneInfo(thing.Map, player.ID)
		travel := &fakeTravel{}
		if state.walks == nil {
			state.walks = map[int]time.Time{plan.Group: began}
		}
		h := &Handler{logger: zap.NewNop(), mazeTravel: travel, dungeonWalks: state, dungeonQuests: state}
		err := h.useDungeonThing(ctx, player, plan, thing)
		return travel.movedTo, err
	}

	if to, _ := use(1616, 1620, &fakeDungeon{}); to != 0 {
		t.Errorf("shut gate led to %d", to)
	}
	if to, _ := use(1616, 1620, &fakeDungeon{done: []int{5241}}); to != 2004 {
		t.Errorf("open gate led to %d", to)
	}
	closed := &fakeDungeon{walks: map[int]time.Time{}, done: []int{5241}}
	if _, err := use(1616, 1620, closed); err != autotask.ErrNoWalk {
		t.Errorf("gate without a walk: %v", err)
	}
	if to, err := use(1616, 1584, closed); err != nil || to != 33 {
		t.Errorf("way out led to %d, %v", to, err)
	}

	opened := 0
	for _, door := range []int{970, 972, 994, 995, 1038} {
		if to, _ := use(969, door, &fakeDungeon{done: []int{3814}}); to == 507 {
			opened++
		}
	}
	if opened != 1 {
		t.Errorf("%d doors led on, want 1", opened)
	}

	bed := &fakeDungeon{asks: true, taken: map[int]bool{}}
	for range 2 {
		_, _ = use(992, 1048, bed)
	}
	idle := &fakeDungeon{taken: map[int]bool{}}
	_, _ = use(992, 1048, idle)
	guarded := &fakeDungeon{asks: true, hunts: true, taken: map[int]bool{}}
	_, _ = use(1759, 1738, guarded)
	if bed.touched != 1 || len(idle.taken) != 0 || len(guarded.taken) != 0 {
		t.Errorf("touched %d, idle %v, guarded %v", bed.touched, idle.taken, guarded.taken)
	}
}
