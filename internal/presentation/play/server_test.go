package play

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"sync/atomic"
	"testing"
	"time"

	"github.com/coder/websocket"
	"go.uber.org/zap"

	"mcgame-server/internal/domain/combat"
	"mcgame-server/internal/infrastructure/config"
	"mcgame-server/internal/infrastructure/rtmp"
	pkgerrors "mcgame-server/pkg/errors"
)

type fixedMaps struct{}

func (fixedMaps) Info(mapID int) MapInfo {
	return MapInfo{ID: mapID, Width: 2000, Height: 1500, Gates: []Gate{{ID: "7", X: 200, Y: 1200, ToMapID: 2}, {ID: "8", X: 1900, Y: 100, ToMapID: 3}}}
}

type fakeGame struct {
	moves    chan [2]float64
	password chan string
	remoteIP chan string
	battle   *combat.Battle
	hp       atomic.Int64
	commands chan map[string]any
	finished chan string
}

func newFakeGame(d *rtmp.RPCDispatcher) *fakeGame {
	g := &fakeGame{moves: make(chan [2]float64, 10), password: make(chan string, 10), remoteIP: make(chan string, 10), commands: make(chan map[string]any, 10), finished: make(chan string, 10)}
	g.hp.Store(80)
	g.registerBattle(d)
	list := []map[string]any{{"id": int64(9007199254740993), "name": "Lan", "level": 5, "classId": 2, "gender": 1}}
	self := map[string]any{"id": int64(9007199254740993), "name": "Lan", "level": 5, "classId": "2", "gender": "1", "posX": "170", "posY": "1230", "secret": "x"}
	d.Register("onConnectAuth", func(ctx *rtmp.RPCContext, args []any) (any, error) {
		g.password <- args[2].(string)
		g.remoteIP <- ctx.Connection.RemoteIP()
		if args[1] != "lan" {
			return nil, pkgerrors.ErrInvalidCredentials
		}
		ctx.Connection.SetSession("s", "account-1", "lan")
		return nil, ctx.Connection.SendCallback("onLogin", map[string]any{"id": "0"})
	})
	d.Register("sendCharList", func(ctx *rtmp.RPCContext, _ []any) (any, error) {
		return nil, ctx.Connection.SendCallback("onIcl", list)
	})
	d.Register("chooseCharactor", func(ctx *rtmp.RPCContext, args []any) (any, error) {
		ctx.Connection.SetCharacter("9007199254740993")
		return nil, nil
	})
	d.Register("sceneLogin", func(ctx *rtmp.RPCContext, _ []any) (any, error) {
		_ = ctx.Connection.SendCallback("onSceneLogin", "1", "1")
		return nil, ctx.Connection.SendCallback("onCreateCharactor", self)
	})
	d.Register("createChars", func(ctx *rtmp.RPCContext, _ []any) (any, error) {
		return nil, ctx.Connection.SendCallback("onCreateChars", map[string]any{"9007199254740993": self, "4": map[string]any{"id": int64(4), "name": "Minh"}})
	})
	d.Register("udcr", func(_ *rtmp.RPCContext, args []any) (any, error) {
		at := args[0].(map[string]any)
		g.moves <- [2]float64{at["x"].(float64), at["y"].(float64)}
		return nil, nil
	})
	d.Register("sceneChange", func(ctx *rtmp.RPCContext, args []any) (any, error) {
		_ = ctx.Connection.SendCallback("onSceneEnter", 2, 220, 163, -1)
		return nil, ctx.Connection.SendCallback("onCreateChars", []map[string]any{})
	})
	return g
}

type player struct {
	t      *testing.T
	socket *websocket.Conn
	nextID int
}

func startGateway(t *testing.T, change func(*config.PlayHTTPConfig)) (*httptest.Server, *fakeGame, *rtmp.Server) {
	t.Helper()
	dispatcher := rtmp.NewRPCDispatcher(zap.NewNop())
	game := newFakeGame(dispatcher)
	connections := rtmp.NewServer(config.RTMPConfig{}, zap.NewNop(), dispatcher)
	cfg := config.PlayHTTPConfig{Enabled: true, MaxConnections: 10, MaxPerIP: 10}
	if change != nil {
		change(&cfg)
	}
	server := httptest.NewServer(NewServer(cfg, 0, connections, dispatcher, fixedMaps{}, game, zap.NewNop()).http.Handler)
	t.Cleanup(server.Close)
	return server, game, connections
}

func dial(t *testing.T, server *httptest.Server, header http.Header) (*player, error) {
	t.Helper()
	socket, _, err := websocket.Dial(t.Context(), strings.Replace(server.URL, "http", "ws", 1)+"/play", &websocket.DialOptions{HTTPHeader: header})
	if err != nil {
		return nil, err
	}
	t.Cleanup(func() { _ = socket.CloseNow() })
	return &player{t: t, socket: socket}, nil
}

func (p *player) next() map[string]any {
	p.t.Helper()
	ctx, cancel := context.WithTimeout(p.t.Context(), 3*time.Second)
	defer cancel()
	_, raw, err := p.socket.Read(ctx)
	if err != nil {
		p.t.Fatalf("read: %v", err)
	}
	if strings.Contains(string(raw), "secret") || strings.Contains(string(raw), "posX") {
		p.t.Fatalf("a field of the old protocol reached the browser: %s", raw)
	}
	var message map[string]any
	if err := json.Unmarshal(raw, &message); err != nil {
		p.t.Fatal(err)
	}
	return message
}

func (p *player) ask(op string, data any) (string, []map[string]any) {
	p.t.Helper()
	p.nextID++
	raw, _ := json.Marshal(map[string]any{"id": p.nextID, "op": op, "data": data})
	if err := p.socket.Write(p.t.Context(), websocket.MessageText, raw); err != nil {
		p.t.Fatal(err)
	}
	var before []map[string]any
	for {
		message := p.next()
		if message["event"] != nil {
			before = append(before, message)
			continue
		}
		if message["replyTo"] != float64(p.nextID) {
			p.t.Fatalf("reply to another request: %v", message)
		}
		if message["ok"] == true {
			return "", append(before, message)
		}
		return message["error"].(map[string]any)["code"].(string), before
	}
}

func (p *player) must(op string, data any) []map[string]any {
	p.t.Helper()
	code, messages := p.ask(op, data)
	if code != "" {
		p.t.Fatalf("%s refused: %s", op, code)
	}
	return messages
}

func inTheWorld(t *testing.T, server *httptest.Server) *player {
	t.Helper()
	p, err := dial(t, server, nil)
	if err != nil {
		t.Fatal(err)
	}
	p.must("session.hello", HelloRequest{Protocol: ProtocolVersion})
	p.must("session.sign_in", SignInRequest{Username: "lan", Password: "pass"})
	p.must("character.enter", EnterRequest{CharacterID: "9007199254740993"})
	return p
}

func TestPlayerSignsInEntersAndMoves(t *testing.T) {
	server, game, _ := startGateway(t, nil)
	p, err := dial(t, server, nil)
	if err != nil {
		t.Fatal(err)
	}
	p.must("session.hello", HelloRequest{Protocol: ProtocolVersion})
	signedIn := p.must("session.sign_in", SignInRequest{Username: "lan", Password: "pass"})
	listed := signedIn[0]["data"].(map[string]any)["characters"].([]any)[0].(map[string]any)
	if listed["id"] != "9007199254740993" || listed["body"] != "female" || listed["profession"] != float64(2) {
		t.Fatalf("character = %v", listed)
	}
	if hash := <-game.password; hash != "1a1dc91c907325c69271ddf0c944bc72" {
		t.Fatalf("password was passed on as %q", hash)
	}

	entered := p.must("character.enter", EnterRequest{CharacterID: "9007199254740993"})
	world := entered[0]["data"].(map[string]any)
	if entered[0]["event"] != "world.entered" || len(world["others"].([]any)) != 1 || world["self"].(map[string]any)["x"] != float64(170) {
		t.Fatalf("entered = %v", entered)
	}

	if code, _ := p.ask("world.move", MoveRequest{X: 180, Y: 1220}); code != string(CodeTooFast) {
		t.Fatalf("a move right after entering gave %q", code)
	}
	time.Sleep(moveInterval + 20*time.Millisecond)
	if code, _ := p.ask("world.move", MoveRequest{X: 1700, Y: 100}); code != string(CodeTooFar) {
		t.Fatalf("a jump across the map gave %q", code)
	}
	if code, _ := p.ask("world.move", MoveRequest{X: -1, Y: 1230}); code != string(CodeTooFar) {
		t.Fatalf("a move off the map gave %q", code)
	}
	p.must("world.move", MoveRequest{X: 200, Y: 1200})
	if at := <-game.moves; at != [2]float64{200, 1200} || len(game.moves) != 0 {
		t.Fatalf("moves = %v", at)
	}

	if code, _ := p.ask("world.use_gate", UseGateRequest{GateID: "8"}); code != string(CodeTooFar) {
		t.Fatalf("a distant gate gave %q", code)
	}
	through := p.must("world.use_gate", UseGateRequest{GateID: "7"})
	world = through[0]["data"].(map[string]any)
	if world["map"].(map[string]any)["id"] != float64(2) || world["self"].(map[string]any)["x"] != float64(220) {
		t.Fatalf("after the gate = %v", world)
	}
}

func TestOperationsAreRefusedOutOfOrder(t *testing.T) {
	server, game, _ := startGateway(t, nil)
	p, err := dial(t, server, nil)
	if err != nil {
		t.Fatal(err)
	}
	refusals := []struct {
		op   string
		data any
		code ErrorCode
	}{
		{"world.move", MoveRequest{}, CodeWrongState},
		{"udcr", Empty{}, CodeUnknownOp},
		{"session.hello", HelloRequest{Protocol: 99}, CodeOldClient},
		{"session.hello", map[string]any{"protocol": "one"}, CodeBadRequest},
		{"session.sign_in", SignInRequest{Username: "lan", Password: "pass"}, CodeWrongState},
	}
	for _, r := range refusals {
		if code, _ := p.ask(r.op, r.data); code != string(r.code) {
			t.Errorf("%s gave %q, want %q", r.op, code, r.code)
		}
	}
	p.must("session.hello", HelloRequest{Protocol: ProtocolVersion})
	if code, _ := p.ask("session.sign_in", SignInRequest{Username: "eve", Password: "pass"}); code != string(CodeBadCredentials) {
		t.Errorf("a wrong name gave %q", code)
	}
	p.must("session.sign_in", SignInRequest{Username: "lan", Password: "pass"})
	if code, _ := p.ask("character.enter", EnterRequest{CharacterID: "4"}); code != string(CodeNotFound) {
		t.Errorf("another player's character gave %q", code)
	}
	if len(game.moves) != 0 {
		t.Error("a refused move reached the game")
	}
}

func TestSecondSignInNeedsTakeOver(t *testing.T) {
	server, _, connections := startGateway(t, nil)
	first := inTheWorld(t, server)
	second, err := dial(t, server, nil)
	if err != nil {
		t.Fatal(err)
	}
	second.must("session.hello", HelloRequest{Protocol: ProtocolVersion})
	if code, _ := second.ask("session.sign_in", SignInRequest{Username: "lan", Password: "pass"}); code != string(CodeAlreadyOnline) {
		t.Fatalf("second sign-in gave %q", code)
	}
	second.must("session.sign_in", SignInRequest{Username: "lan", Password: "pass", TakeOver: true})
	ended := first.next()
	if ended["event"] != "session.ended" || ended["data"].(map[string]any)["reason"] != EndedElsewhere {
		t.Fatalf("first session got %v", ended)
	}
	if !connections.IsAccountOnline("account-1", 0) {
		t.Fatal("the new session was lost with the old one")
	}
}

func TestFloodEndsTheSession(t *testing.T) {
	server, _, _ := startGateway(t, nil)
	p, err := dial(t, server, nil)
	if err != nil {
		t.Fatal(err)
	}
	for range messageBurst + 20 {
		if p.socket.Write(t.Context(), websocket.MessageText, []byte(`{"id":1,"op":"session.ping","data":{}}`)) != nil {
			break
		}
	}
	for range messageBurst + 20 {
		if m := p.next(); m["event"] == "session.ended" {
			return
		}
	}
	t.Fatal("a flood was answered in full")
}

func TestConnectionLimitsAndOrigins(t *testing.T) {
	server, game, _ := startGateway(t, func(c *config.PlayHTTPConfig) {
		c.MaxPerIP, c.TrustProxy, c.AllowedOrigins = 1, true, []string{"play.test"}
	})
	from := func(ip, origin string) http.Header {
		return http.Header{"X-Real-Ip": {ip}, "Origin": {origin}}
	}
	if _, err := dial(t, server, from("10.0.0.9", "http://evil.test")); err == nil {
		t.Fatal("a page from another site connected")
	}
	p, err := dial(t, server, from("10.0.0.1", "http://play.test"))
	if err != nil {
		t.Fatal(err)
	}
	if _, err := dial(t, server, from("10.0.0.1", "http://play.test")); err == nil {
		t.Fatal("a second connection from one address was accepted")
	}
	p.must("session.hello", HelloRequest{Protocol: ProtocolVersion})
	p.must("session.sign_in", SignInRequest{Username: "lan", Password: "pass"})
	if ip := <-game.remoteIP; ip != "10.0.0.1" {
		t.Fatalf("login saw the address %q", ip)
	}
}

func TestTypeScriptFileIsCurrent(t *testing.T) {
	raw, err := os.ReadFile("../../../docs/protocol/play.ts")
	if err != nil {
		t.Fatal(err)
	}
	if string(raw) != TypeScript() {
		t.Fatal("docs/protocol/play.ts is out of date: run make protocol")
	}
}
