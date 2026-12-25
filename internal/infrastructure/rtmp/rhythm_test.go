package rtmp

import (
	"net"
	"testing"
	"time"

	proxyproto "github.com/pires/go-proxyproto"
	"go.uber.org/zap"

	"mcgame-server/internal/infrastructure/config"
)

func TestRemoteIP_IsTheOneOurProxyNames(t *testing.T) {
	raw, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	listener := &proxyproto.Listener{Listener: raw, ReadHeaderTimeout: time.Second, ConnPolicy: proxyPolicy}
	defer listener.Close()
	client, err := net.Dial("tcp", raw.Addr().String())
	if err != nil {
		t.Fatal(err)
	}
	defer client.Close()
	if _, err := client.Write([]byte("PROXY TCP4 203.0.113.7 172.18.0.5 50000 1935\r\nhello")); err != nil {
		t.Fatal(err)
	}
	accepted, err := listener.Accept()
	if err != nil {
		t.Fatal(err)
	}
	defer accepted.Close()
	if got := NewConnection(1, accepted, nil, zap.NewNop()).RemoteIP(); got != "203.0.113.7" {
		t.Fatalf("address %q", got)
	}
}

func TestProxyPolicy_AStrangerCannotNameAnAddress(t *testing.T) {
	for address, want := range map[string]proxyproto.Policy{
		"172.18.0.5:4000": proxyproto.REQUIRE, "127.0.0.1:4000": proxyproto.REQUIRE, "198.51.100.9:4000": proxyproto.REJECT,
	} {
		peer, err := net.ResolveTCPAddr("tcp", address)
		if err != nil {
			t.Fatal(err)
		}
		if got, err := proxyPolicy(proxyproto.ConnPolicyOptions{Upstream: peer}); err != nil || got != want {
			t.Errorf("%s: %v, %v", address, got, err)
		}
	}
}

func TestTakeRhythms_CountsTheCallsOfSignedInPlayers(t *testing.T) {
	dispatcher := NewRPCDispatcher(zap.NewNop())
	s := NewServer(config.RTMPConfig{}, zap.NewNop(), dispatcher)
	player, guest := NewConnection(1, nil, dispatcher, zap.NewNop()), NewConnection(2, nil, dispatcher, zap.NewNop())
	player.SetRemoteIP("203.0.113.7")
	player.SetSession("s", "account", "name")
	s.sessions.Store(player.ID, player)
	s.sessions.Store(guest.ID, guest)
	for range 3 {
		_, _ = dispatcher.Dispatch(player, "clickNpc", nil)
		_, _ = dispatcher.Dispatch(guest, "clickNpc", nil)
	}
	got := s.TakeRhythms()
	if len(got) != 1 || got[0].AccountID != "account" || got[0].Address != "203.0.113.7" || got[0].Window.Calls != 3 {
		t.Fatalf("%+v", got)
	}
	if again := s.TakeRhythms(); again[0].Window.Calls != 0 {
		t.Fatalf("not counted anew: %+v", again)
	}
}
