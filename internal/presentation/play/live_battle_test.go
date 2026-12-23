// Fights real battles on a running local server: chat, a dropped connection in the middle of a
// battle, the rewards, a defeat or a win, and the bag. Runs only with MCGAME_TEST_PLAY_URL set.
package play

import (
	"net/http/httptest"
	"os"
	"testing"
	"time"
)

const huntingMap = 2

func (p *player) toMap(id int, world map[string]any) map[string]any {
	p.t.Helper()
	area, self := world["map"].(map[string]any), world["self"].(map[string]any)
	if area["id"] == float64(id) {
		return world
	}
	for _, raw := range area["gates"].([]any) {
		gate := raw.(map[string]any)
		if gate["toMapId"] == float64(id) {
			p.walk(self["x"].(float64), self["y"].(float64), gate["x"].(float64), gate["y"].(float64))
			return find(p.must("world.use_gate", UseGateRequest{GateID: gate["id"].(string)}), "world.entered")
		}
	}
	p.t.Fatalf("no gate to map %d", id)
	return nil
}

func (p *player) seek(self map[string]any) map[string]any {
	p.t.Helper()
	x, y := int(self["x"].(float64)), int(self["y"].(float64))
	for i := range 120 {
		time.Sleep(moveInterval + 50*time.Millisecond)
		if started := find(p.must("world.move", MoveRequest{X: x + 60*(i%2), Y: y}), "battle.started"); started != nil {
			return started
		}
	}
	p.t.Fatal("no monsters met")
	return nil
}

func (p *player) fightOn(fighters []any, skill int) map[string]any {
	p.t.Helper()
	for range 40 {
		target := -1
		for _, raw := range fighters {
			if f := raw.(map[string]any); f["side"] == SideEnemy && f["hp"].(float64) > 0 {
				target = int(f["place"].(float64))
			}
		}
		time.Sleep(250 * time.Millisecond)
		request := BattleActRequest{Action: ActionSkill, Target: target, SkillID: skill}
		code, messages := p.ask("battle.act", request)
		if code == string(CodeNotEnoughMP) {
			request.Action = ActionAttack
			code, messages = p.ask("battle.act", request)
			for code == string(CodeTooFast) {
				time.Sleep(250 * time.Millisecond)
				code, messages = p.ask("battle.act", request)
			}
		}
		round := find(messages, "battle.round")
		if code != "" || round == nil {
			p.t.Fatalf("acting gave %q, %v", code, messages)
		}
		p.t.Logf("round %v: %v", round["round"], round["steps"])
		if round["ended"] == true {
			return round
		}
		fighters = round["fighters"].([]any)
	}
	p.t.Fatal("the battle did not end")
	return nil
}

func TestLiveBattle(t *testing.T) {
	address := os.Getenv("MCGAME_TEST_PLAY_URL")
	if address == "" {
		t.Skip("MCGAME_TEST_PLAY_URL is not set")
	}
	server := &httptest.Server{URL: address}
	p, world := livePlayer(t, server, "admin1", "Lam")
	if message := find(p.must("chat.say", SayRequest{Scope: ScopeMap, Text: "xin chào"}), "chat.message"); message["text"] != "xin chào" {
		t.Fatalf("chat = %v", message)
	}
	list := p.must("battle.skills", Empty{})
	skill := int(list[len(list)-1]["data"].(map[string]any)["skills"].([]any)[0].(map[string]any)["id"].(float64))
	if self := world["self"].(map[string]any); self != nil {
		p.must("world.go_safe", Empty{})
	}
	p.must("session.ping", Empty{})
	_ = p.socket.CloseNow()
	time.Sleep(2 * time.Second)

	p, world = livePlayer(t, server, "admin1", "Lam")
	self := p.toMap(huntingMap, world)["self"].(map[string]any)
	started := p.seek(self)
	t.Logf("met %v", started["fighters"])
	time.Sleep(300 * time.Millisecond)
	p.must("battle.act", BattleActRequest{Action: ActionDefend})
	_ = p.socket.CloseNow()
	time.Sleep(2 * time.Second)

	p, _ = dial(t, server, nil)
	p.must("session.hello", HelloRequest{Protocol: ProtocolVersion})
	reply := p.must("session.sign_in", SignInRequest{Username: "admin1", Password: devPassword, TakeOver: true})
	id := reply[len(reply)-1]["data"].(map[string]any)["characters"].([]any)[0].(map[string]any)["id"].(string)
	entered := p.must("character.enter", EnterRequest{CharacterID: id})
	resumed := find(entered, "battle.started")
	if resumed == nil || resumed["resumed"] != true {
		t.Fatalf("the battle was not resumed: %v", entered)
	}
	before := find(entered, "self.changed")
	last := p.fightOn(resumed["fighters"].([]any), skill)
	done := p.must("battle.finish", Empty{})
	after := find(done, "self.changed")
	reward := done[len(done)-1]["data"].(map[string]any)
	t.Logf("outcome %v, rewards %v\nbefore %v\nafter  %v", last["outcome"], reward, before, after)
	if last["outcome"] == OutcomeWon && (reward["exp"].(float64) <= 0 || after["exp"] == before["exp"] && after["level"] == before["level"]) {
		t.Fatal("a won battle gave no experience")
	}
	if after["hp"] == float64(0) {
		time.Sleep(1200 * time.Millisecond)
		if back := find(p.must("world.go_safe", Empty{}), "self.changed"); back["hp"].(float64) <= 0 {
			t.Fatalf("not revived: %v", back)
		}
	}
	bag := p.must("bag.list", Empty{})
	t.Logf("bag %v", bag[len(bag)-1]["data"])
}

func bagOf(messages []map[string]any) []any {
	return messages[len(messages)-1]["data"].(map[string]any)["items"].([]any)
}

func TestLiveBag(t *testing.T) {
	address := os.Getenv("MCGAME_TEST_PLAY_URL")
	if address == "" {
		t.Skip("MCGAME_TEST_PLAY_URL is not set")
	}
	p, _ := livePlayer(t, &httptest.Server{URL: address}, "admin1", "Lam")
	items := bagOf(p.must("bag.list", Empty{}))
	if len(items) == 0 {
		t.Skip("the bag is empty")
	}
	for _, raw := range items {
		item := raw.(map[string]any)
		time.Sleep(1200 * time.Millisecond)
		request := BagItemRequest{ID: item["id"].(string)}
		code, messages := p.ask("bag.use", request)
		t.Logf("%v: %q, stats %v, bag %v", item, code, find(messages, "self.changed"), messages)
		if item["kind"] == ItemEquipment && code == "" {
			time.Sleep(1200 * time.Millisecond)
			t.Logf("taken off: %v", bagOf(p.must("bag.take_off", request)))
		}
	}
}
