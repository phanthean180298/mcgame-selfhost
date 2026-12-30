package play

import (
	"context"
	"encoding/json"
	"math"
	"net/http"
	"net/http/httptest"
	"reflect"
	"strings"
	"testing"
	"time"

	"github.com/coder/websocket"
	"go.uber.org/zap"

	"mcgame-server/internal/infrastructure/config"
	"mcgame-server/internal/infrastructure/rtmp"
	pkgerrors "mcgame-server/pkg/errors"
)

func startRemote(t *testing.T) (*httptest.Server, *rtmp.Server, chan string) {
	t.Helper()
	dispatcher := rtmp.NewRPCDispatcher(zap.NewNop())
	addresses := make(chan string, 10)
	dispatcher.Register("onConnectAuth", func(ctx *rtmp.RPCContext, args []any) (any, error) {
		addresses <- ctx.Connection.RemoteIP()
		if args[1] != "lan" {
			return nil, pkgerrors.ErrInvalidCredentials
		}
		ctx.Connection.SetSession("s", "account-1", "lan")
		return nil, ctx.Connection.SendCallback("onLogin", map[string]any{"id": int64(7), "items": []map[string]any{}})
	})
	dispatcher.Register("double", func(_ *rtmp.RPCContext, args []any) (any, error) {
		return args[0].(float64) * 2, nil
	})
	dispatcher.Register("refuse", func(*rtmp.RPCContext, []any) (any, error) {
		return nil, pkgerrors.ErrInvalidCredentials
	})
	connections := rtmp.NewServer(config.RTMPConfig{}, zap.NewNop(), dispatcher)
	cfg := config.PlayHTTPConfig{MaxConnections: 10, MaxPerIP: 10, TrustProxy: true}
	server := httptest.NewServer(NewServer(cfg, 0, connections, dispatcher, fixedMaps{}, nil, zap.NewNop()).http.Handler)
	t.Cleanup(server.Close)
	return server, connections, addresses
}

func dialRemote(t *testing.T, server *httptest.Server, header http.Header) (*websocket.Conn, error) {
	t.Helper()
	socket, _, err := websocket.Dial(t.Context(), strings.Replace(server.URL, "http", "ws", 1)+"/remote", &websocket.DialOptions{HTTPHeader: header})
	if err == nil {
		t.Cleanup(func() { _ = socket.CloseNow() })
	}
	return socket, err
}

func say(t *testing.T, socket *websocket.Conn, text string) {
	t.Helper()
	if err := socket.Write(t.Context(), websocket.MessageText, []byte(text)); err != nil {
		t.Fatal(err)
	}
}

func hear(t *testing.T, socket *websocket.Conn) map[string]any {
	t.Helper()
	ctx, cancel := context.WithTimeout(t.Context(), 3*time.Second)
	defer cancel()
	_, raw, err := socket.Read(ctx)
	if err != nil {
		t.Fatalf("read: %v", err)
	}
	var message map[string]any
	if err := json.Unmarshal(raw, &message); err != nil {
		t.Fatal(err)
	}
	return message
}

func TestRemote_SignsInCallsAndLeaves(t *testing.T) {
	server, connections, addresses := startRemote(t)
	socket, err := dialRemote(t, server, http.Header{"X-Real-Ip": {"203.0.113.7"}})
	if err != nil {
		t.Fatal(err)
	}
	say(t, socket, `{"app":"line/1","connect":["L","lan","proof",null,"false",1]}`)

	want := map[string]any{"call": "onLogin", "args": []any{map[string]any{"id": 7.0, "items": []any{}}}}
	if got := hear(t, socket); !reflect.DeepEqual(got, want) {
		t.Fatalf("got %v, want %v", got, want)
	}
	if got := hear(t, socket); got["id"] != 1.0 || got["ok"] != true {
		t.Fatalf("connect answer: %v", got)
	}
	if ip := <-addresses; ip != "203.0.113.7" {
		t.Fatalf("address %q", ip)
	}

	say(t, socket, `{"id":2,"call":"double","args":[21]}`)
	if got := hear(t, socket); got["id"] != 2.0 || got["value"] != 42.0 {
		t.Fatalf("call answer: %v", got)
	}
	say(t, socket, `{"id":3,"call":"refuse","args":[]}`)
	if got := hear(t, socket); got["id"] != 3.0 || got["ok"] != false {
		t.Fatalf("refused call: %v", got)
	}

	_ = socket.Close(websocket.StatusNormalClosure, "")
	for deadline := time.Now().Add(3 * time.Second); connections.ConnectionCount() > 0; time.Sleep(10 * time.Millisecond) {
		if time.Now().After(deadline) {
			t.Fatal("the connection stayed after the page left")
		}
	}
}

func TestRemote_TellsWhySignInFailedAndCloses(t *testing.T) {
	server, _, _ := startRemote(t)
	socket, err := dialRemote(t, server, nil)
	if err != nil {
		t.Fatal(err)
	}
	say(t, socket, `{"app":"master/test/","connect":["G","minh","proof",null,"false","x"]}`)
	got := hear(t, socket)
	if value, _ := got["value"].(map[string]any); got["ok"] != false || value["application"] != rtmp.ErrLoginFailed {
		t.Fatalf("got %v", got)
	}
	if _, _, err := socket.Read(t.Context()); err == nil {
		t.Fatal("still open")
	}
}

func TestRemote_ClosesOnAnythingElseFirst(t *testing.T) {
	for name, text := range map[string]string{
		"a call before connecting": `{"id":2,"call":"double","args":[1]}`,
		"an unknown app":           `{"app":"admin","connect":["L","lan","proof"]}`,
		"no JSON":                  `hello`,
	} {
		t.Run(name, func(t *testing.T) {
			server, _, addresses := startRemote(t)
			socket, err := dialRemote(t, server, nil)
			if err != nil {
				t.Fatal(err)
			}
			say(t, socket, text)
			if _, _, err := socket.Read(t.Context()); err == nil {
				t.Fatal("answered")
			}
			if len(addresses) > 0 {
				t.Fatal("reached the sign-in")
			}
		})
	}
}

func TestRemote_RefusesPagesOfOtherSites(t *testing.T) {
	server, _, _ := startRemote(t)
	if _, err := dialRemote(t, server, http.Header{"Origin": {"https://elsewhere.example"}}); err == nil {
		t.Fatal("accepted")
	}
	if _, err := dialRemote(t, server, http.Header{"Origin": {server.URL}}); err != nil {
		t.Fatalf("own page refused: %v", err)
	}
}

func TestAsPageValue(t *testing.T) {
	got, err := asPageValue(map[string]any{"a": int64(5), "b": math.NaN(), "c": []int{1, 2}, "d": nil, "e": map[string]any{}})
	if err != nil {
		t.Fatal(err)
	}
	want := map[string]any{"a": 5.0, "b": nil, "c": []any{1.0, 2.0}, "d": nil, "e": map[string]any{}}
	if !reflect.DeepEqual(got, want) {
		t.Fatalf("got %#v, want %#v", got, want)
	}
}
