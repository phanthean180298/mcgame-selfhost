package rtmp

import (
	"context"
	"sync"
	"testing"
)

type crowdTransport struct {
	mu    sync.Mutex
	calls []string
	ids   []int64
}

func (t *crowdTransport) Kind() string { return "test" }
func (t *crowdTransport) Close() error { return nil }
func (t *crowdTransport) WriteCommand(_ context.Context, method string, args []any) error {
	t.mu.Lock()
	defer t.mu.Unlock()
	id, _ := args[0].(int64)
	if payload, ok := args[0].(map[string]any); ok {
		id, _ = payload["id"].(int64)
	}
	t.calls, t.ids = append(t.calls, method), append(t.ids, id)
	return nil
}
func (t *crowdTransport) WriteCommandSync(ctx context.Context, method string, args []any) error {
	return t.WriteCommand(ctx, method, args)
}
func (t *crowdTransport) WriteResult(context.Context, int64, any) error  { return nil }
func (t *crowdTransport) WriteError(context.Context, int64, error) error { return nil }

func (t *crowdTransport) shown() map[int64]bool {
	t.mu.Lock()
	defer t.mu.Unlock()
	shown := map[int64]bool{}
	for i, method := range t.calls {
		switch method {
		case callbackEntered:
			shown[t.ids[i]] = true
		case callbackLeft:
			delete(shown, t.ids[i])
		}
	}
	return shown
}

func (t *crowdTransport) count(method string) int {
	t.mu.Lock()
	defer t.mu.Unlock()
	n := 0
	for _, call := range t.calls {
		if call == method {
			n++
		}
	}
	return n
}

type crowdSource struct {
	x      map[int64]int
	group  map[int64]struct{}
	friend map[int64]struct{}
}

func (s *crowdSource) CrowdPlace(id int64) (int, int, bool) { x, ok := s.x[id]; return x, 0, ok }
func (s *crowdSource) CrowdRelations(id int64) CrowdRelations {
	if id != 1 {
		return CrowdRelations{}
	}
	return CrowdRelations{Group: s.group, Close: s.friend}
}
func (s *crowdSource) CrowdPlayer(id int64) map[string]any { return map[string]any{"id": id} }

type crowdPlayer struct {
	conn *Connection
	out  *crowdTransport
}

func fullMap(t *testing.T, players, limit int) (*SceneManager, *crowdSource, []crowdPlayer) {
	t.Helper()
	sm, source := NewSceneManager(), &crowdSource{x: map[int64]int{}}
	sm.LimitCrowds(limit, source)
	var all []crowdPlayer
	for i := 1; i <= players; i++ {
		id := int64(i)
		source.x[id] = i * 10
		conn, out := &Connection{ID: uint32(i)}, &crowdTransport{}
		conn.SetTransport(out)
		conn.SetSceneInfo(1, id)
		sm.AddToScene(0, 1, conn)
		sm.BroadcastToScene(0, 1, conn.ID, callbackEntered, map[string]any{"id": id})
		ids, _ := sm.VisibleCharacters(0, 1, conn, id)
		for other := range ids {
			_ = out.WriteCommand(context.Background(), callbackEntered, []any{map[string]any{"id": other}})
		}
		all = append(all, crowdPlayer{conn, out})
	}
	return sm, source, all
}

func look(sm *SceneManager, times int) {
	for range times {
		for _, key := range sm.crowdedScenes() {
			sm.lookOver(key)
		}
	}
}

func TestMapBelowTheLimitSendsEverythingToEverybody(t *testing.T) {
	sm, _, all := fullMap(t, 6, 5)
	sm.BroadcastToScene(0, 1, 1, callbackWalked, map[string]any{"id": int64(1)})
	if len(sm.crowdedScenes()) != 0 {
		t.Fatal("the map must not count as crowded")
	}
	for _, p := range all[1:] {
		if p.out.count(callbackWalked) != 1 {
			t.Fatalf("player %d did not get the step", p.conn.ID)
		}
	}
}

func TestCrowdedMapShowsTheNearestAndKeepsClientsInStep(t *testing.T) {
	sm, _, all := fullMap(t, 40, 5)
	look(sm, 10)
	for _, p := range all {
		shown := p.out.shown()
		if len(shown) != 5 || shown[int64(p.conn.ID)] {
			t.Fatalf("player %d sees %v", p.conn.ID, shown)
		}
		for id := range sm.crowds[sceneKey{0, 1}].visible[p.conn.ID] {
			if !shown[id] {
				t.Fatalf("player %d was not told about %d", p.conn.ID, id)
			}
		}
	}
	if shown := all[19].out.shown(); !shown[19] || !shown[21] {
		t.Fatalf("player 20 does not see the neighbours: %v", shown)
	}
	before := all[39].out.count(callbackWalked)
	sm.BroadcastToScene(0, 1, 1, callbackWalked, map[string]any{"id": int64(1)})
	if all[1].out.count(callbackWalked) != 1 || all[39].out.count(callbackWalked) != before {
		t.Fatal("a step must reach the neighbour and not the far end")
	}
	sm.BroadcastToScene(0, 1, 1, "onSay", map[string]any{"id": int64(1)})
	if all[39].out.count("onSay") != 1 {
		t.Fatal("chat must reach everybody")
	}
}

func TestGroupComesFirstAndFriendsTakeAtMostHalf(t *testing.T) {
	sm, source, all := fullMap(t, 40, 6)
	source.group = map[int64]struct{}{40: {}}
	source.friend = map[int64]struct{}{30: {}, 31: {}, 32: {}, 33: {}, 34: {}, 35: {}}
	look(sm, 10)
	shown := all[0].out.shown()
	for _, id := range []int64{40, 30, 31, 32, 2, 3} {
		if !shown[id] {
			t.Fatalf("player %d is missing: %v", id, shown)
		}
	}
	if len(shown) != 6 {
		t.Fatalf("sees %v", shown)
	}
}

func TestLeavingTheCrowdRemovesThePlayerAndRefillsTheLists(t *testing.T) {
	sm, _, all := fullMap(t, 40, 5)
	look(sm, 10)
	for _, p := range all[7:] {
		sm.RemoveFromScene(0, 1, p.conn.ID)
		sm.BroadcastToScene(0, 1, 0, callbackLeft, int64(p.conn.ID))
	}
	look(sm, 3)
	if len(sm.crowdedScenes()) != 1 {
		t.Fatal("seven players are still above the limit")
	}
	sm.RemoveFromScene(0, 1, 7)
	sm.BroadcastToScene(0, 1, 0, callbackLeft, int64(7))
	sm.RemoveFromScene(0, 1, 6)
	look(sm, 3)
	if len(sm.crowdedScenes()) != 0 {
		t.Fatal("the map is no longer crowded")
	}
	for _, p := range all[:5] {
		if shown := p.out.shown(); len(shown) != 4 {
			t.Fatalf("player %d sees %v", p.conn.ID, shown)
		}
	}
}

func TestTheWholeGroupMovesForThoseWhoSeeOneOfIt(t *testing.T) {
	sm, _, all := fullMap(t, 40, 5)
	look(sm, 10)
	sm.BroadcastToScene(0, 1, 1, callbackWalked, map[string]any{"id": int64(1), "mList": map[string]any{
		"head": map[string]any{"obj": int64(1), "next": map[string]any{"obj": int64(39)}}}})
	if all[39].out.count(callbackWalked) != 1 {
		t.Fatal("player 40 sees member 39, so the step of the leader must arrive")
	}
}
