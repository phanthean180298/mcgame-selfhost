// Plays the first slice with two players against a running local server. Set MCGAME_TEST_PLAY_URL
// to run it, for example http://127.0.0.1:8888. It uses the two accounts of supabase/seeds/dev and
// creates one character on each account that has none.
package play

import (
	"net/http/httptest"
	"os"
	"testing"
	"time"
)

const (
	devPassword = "123456"
	townMap     = 1
)

func (p *player) waitFor(event string) map[string]any {
	p.t.Helper()
	for {
		if m := p.next(); m["event"] == event {
			return m["data"].(map[string]any)
		}
	}
}

func find(messages []map[string]any, event string) map[string]any {
	for _, m := range messages {
		if m["event"] == event {
			return m["data"].(map[string]any)
		}
	}
	return nil
}

func livePlayer(t *testing.T, server *httptest.Server, account, name string) (*player, map[string]any) {
	t.Helper()
	p, err := dial(t, server, nil)
	if err != nil {
		t.Fatal(err)
	}
	p.must("session.hello", HelloRequest{Protocol: ProtocolVersion})
	reply := p.must("session.sign_in", SignInRequest{Username: account, Password: devPassword, TakeOver: true})
	list := reply[len(reply)-1]["data"].(map[string]any)["characters"].([]any)
	if len(list) == 0 {
		reply = p.must("character.create", CreateCharacterRequest{Name: name, Profession: 1, Body: BodyFemale})
		list = reply[len(reply)-1]["data"].(map[string]any)["characters"].([]any)
	}
	if len(list) == 0 {
		t.Fatal("no character after creating one")
	}
	id := list[0].(map[string]any)["id"].(string)
	world := find(p.must("character.enter", EnterRequest{CharacterID: id}), "world.entered")
	if world == nil {
		t.Fatal("entering gave no world")
	}
	return p, world
}

func (p *player) walk(x, y, toX, toY float64) {
	p.t.Helper()
	const step = 200.0
	for distance(int(x), int(y), int(toX), int(toY)) > 1 {
		share := min(1, step/distance(int(x), int(y), int(toX), int(toY)))
		x, y = x+(toX-x)*share, y+(toY-y)*share
		time.Sleep(moveInterval + 50*time.Millisecond)
		if find(p.must("world.move", MoveRequest{X: int(x), Y: int(y)}), "battle.started") != nil {
			p.escape()
		}
	}
}

func (p *player) escape() {
	p.t.Helper()
	time.Sleep(300 * time.Millisecond)
	round := find(p.must("battle.act", BattleActRequest{Action: ActionEscape}), "battle.round")
	if round["ended"] != true || round["outcome"] != OutcomeEscaped {
		p.t.Fatalf("escape gave %v", round)
	}
	p.must("battle.finish", Empty{})
}

func TestLiveTwoPlayers(t *testing.T) {
	address := os.Getenv("MCGAME_TEST_PLAY_URL")
	if address == "" {
		t.Skip("MCGAME_TEST_PLAY_URL is not set")
	}
	server := &httptest.Server{URL: address}
	first, world := livePlayer(t, server, "admin1", "Lam")
	world = first.toMap(townMap, world)
	second, secondWorld := livePlayer(t, server, "admin2", "Minh")
	secondWorld = second.toMap(townMap, secondWorld)

	self := world["self"].(map[string]any)
	other := secondWorld["self"].(map[string]any)
	area := world["map"].(map[string]any)
	t.Logf("map %v, gates %v, first %v, second sees %d others", area["id"], area["gates"], self, len(secondWorld["others"].([]any)))
	if joined := first.waitFor("world.actor_joined")["actor"].(map[string]any); joined["id"] != other["id"] {
		t.Fatalf("first saw %v join", joined)
	}
	if others := secondWorld["others"].([]any); len(others) != 1 || others[0].(map[string]any)["id"] != self["id"] {
		t.Fatalf("second sees %v", others)
	}

	gate := area["gates"].([]any)[0].(map[string]any)
	first.walk(self["x"].(float64), self["y"].(float64), gate["x"].(float64), gate["y"].(float64))
	if moved := second.waitFor("world.actor_moved"); moved["actorId"] != self["id"] {
		t.Fatalf("second saw %v move", moved)
	}
	next := find(first.must("world.use_gate", UseGateRequest{GateID: gate["id"].(string)}), "world.entered")
	if next["map"].(map[string]any)["id"] != gate["toMapId"] {
		t.Fatalf("the gate led to %v", next["map"])
	}
	if left := second.waitFor("world.actor_left"); left["actorId"] != self["id"] {
		t.Fatalf("second saw %v leave", left)
	}

	back := next["map"].(map[string]any)["gates"].([]any)
	for _, raw := range back {
		home := raw.(map[string]any)
		if home["toMapId"] != area["id"] {
			continue
		}
		at := next["self"].(map[string]any)
		first.walk(at["x"].(float64), at["y"].(float64), home["x"].(float64), home["y"].(float64))
		first.must("world.use_gate", UseGateRequest{GateID: home["id"].(string)})
		second.waitFor("world.actor_joined")
	}

	_ = first.socket.CloseNow()
	if left := second.waitFor("world.actor_left"); left["actorId"] != self["id"] {
		t.Fatalf("after a lost connection second saw %v leave", left)
	}
}

func TestLiveNameTaken(t *testing.T) {
	address := os.Getenv("MCGAME_TEST_PLAY_URL")
	if address == "" {
		t.Skip("MCGAME_TEST_PLAY_URL is not set")
	}
	p, err := dial(t, &httptest.Server{URL: address}, nil)
	if err != nil {
		t.Fatal(err)
	}
	p.must("session.hello", HelloRequest{Protocol: ProtocolVersion})
	p.must("session.sign_in", SignInRequest{Username: "admin2", Password: devPassword, TakeOver: true})
	if code, _ := p.ask("character.create", CreateCharacterRequest{Name: "Lam", Profession: 1, Body: BodyMale}); code != string(CodeNameTaken) {
		t.Fatalf("a name in use gave %q", code)
	}
}
