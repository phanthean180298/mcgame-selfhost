// The limits of the game port against real sockets, and the call budget.
package rtmp

import (
	"errors"
	"fmt"
	"net"
	"strings"
	"testing"
	"time"

	"github.com/jackc/pgx/v5/pgconn"
	"go.uber.org/zap"

	"mcgame-server/internal/infrastructure/config"
	pkgerrors "mcgame-server/pkg/errors"
)

func startServer(t *testing.T, cfg config.RTMPConfig) (*Server, string) {
	t.Helper()
	free, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	cfg.Host, cfg.Port, cfg.ChunkSize, cfg.WindowAckSize = "127.0.0.1", free.Addr().(*net.TCPAddr).Port, 4096, 2500000
	_ = free.Close()
	s := NewServer(cfg, zap.NewNop(), NewRPCDispatcher(zap.NewNop()))
	go func() { _ = s.Start() }()
	t.Cleanup(func() { _ = s.Stop() })
	return s, fmt.Sprintf("127.0.0.1:%d", cfg.Port)
}

func open(t *testing.T, address string) net.Conn {
	t.Helper()
	var conn net.Conn
	var err error
	for range 50 {
		if conn, err = net.Dial("tcp", address); err == nil {
			t.Cleanup(func() { _ = conn.Close() })
			return conn
		}
		time.Sleep(20 * time.Millisecond)
	}
	t.Fatal(err)
	return nil
}

func closedWithin(conn net.Conn, wait time.Duration) bool {
	_ = conn.SetReadDeadline(time.Now().Add(wait))
	_, err := conn.Read(make([]byte, 1))
	var timeout net.Error
	return err != nil && !(errors.As(err, &timeout) && timeout.Timeout())
}

func TestPortRefusesMoreThanItsLimits(t *testing.T) {
	for name, cfg := range map[string]config.RTMPConfig{
		"total":       {MaxConnections: 2, MaxPerIP: 50},
		"per address": {MaxConnections: 50, MaxPerIP: 2},
	} {
		t.Run(name, func(t *testing.T) {
			_, address := startServer(t, cfg)
			first, second := open(t, address), open(t, address)
			if closedWithin(first, 100*time.Millisecond) || closedWithin(second, 100*time.Millisecond) {
				t.Fatal("a connection within the limit was closed")
			}
			if !closedWithin(open(t, address), time.Second) {
				t.Fatal("the third connection stayed open")
			}
		})
	}
}

func TestPortClosesASilentHandshake(t *testing.T) {
	s, address := startServer(t, config.RTMPConfig{MaxConnections: 5, MaxPerIP: 5, HandshakeTimeout: 200 * time.Millisecond})
	if !closedWithin(open(t, address), 2*time.Second) {
		t.Fatal("a client that never speaks kept its place")
	}
	for range 50 {
		s.guard.mu.Lock()
		left := s.guard.open
		s.guard.mu.Unlock()
		if left == 0 {
			return
		}
		time.Sleep(20 * time.Millisecond)
	}
	t.Fatal("the place was not given back")
}

func TestAddressOpeningConnectionsTooFast(t *testing.T) {
	now := time.Now()
	g := newConnectionGuard(config.RTMPConfig{MaxConnections: 100, MaxPerIP: 3})
	g.now = func() time.Time { return now }
	for range 3 {
		if refused := g.take("a"); refused != "" {
			t.Fatal(refused)
		}
		g.release("a")
	}
	if refused := g.take("a"); refused != refusedTooFast {
		t.Fatalf("got %q", refused)
	}
	if refused := g.take("b"); refused != "" {
		t.Fatalf("another address got %q", refused)
	}
	now = now.Add(newConnectionWindow)
	if refused := g.take("a"); refused != "" {
		t.Fatalf("after the pause got %q", refused)
	}
}

func TestCallBudget(t *testing.T) {
	now := time.Now()
	b := newCallBudget(now)
	count := func(method string, times int) (allowed int) {
		for range times {
			if b.allow(method, now) {
				allowed++
			}
		}
		return allowed
	}
	if got := count("one", 50); got != methodBurst {
		t.Fatalf("one method: %d calls allowed", got)
	}
	total := methodBurst
	for i := range 40 {
		total += count(fmt.Sprint("m", i), 10)
	}
	if total > callBurst {
		t.Fatalf("%d calls allowed at once", total)
	}
	now = now.Add(time.Second)
	if got := count("one", 50); got != methodCallsPerSecond {
		t.Fatalf("after a second: %d calls allowed", got)
	}
}

func TestCallsNeedSignIn(t *testing.T) {
	d := NewRPCDispatcher(zap.NewNop())
	d.Register("buy", func(*RPCContext, []interface{}) (interface{}, error) { return "bought", nil })
	conn := NewConnection(1, nil, d, zap.NewNop())
	if _, err := d.Dispatch(conn, "buy", nil); !errors.Is(err, pkgerrors.ErrUnauthorized) {
		t.Fatalf("got %v", err)
	}
	conn.SetSession("s", "account", "player")
	if _, err := d.Dispatch(conn, "buy", nil); err != nil {
		t.Fatal(err)
	}
}

func TestDatabaseErrorsStayOnTheServer(t *testing.T) {
	if got := PublicMessage(fmt.Errorf("save: %w", &pgconn.PgError{Message: "relation player.x"})); got != busyMessage {
		t.Fatal(got)
	}
	if got := PublicMessage(errors.New("Không đủ bạc.")); got != "Không đủ bạc." {
		t.Fatal(got)
	}
}

func TestWaitingInLineKeepsTheConnection(t *testing.T) {
	client, server := net.Pipe()
	defer client.Close()
	defer server.Close()
	conn := NewConnection(1, server, NewRPCDispatcher(zap.NewNop()), zap.NewNop())
	conn.openedAt = time.Now().Add(-2 * time.Minute)
	if !conn.signInOverdue(time.Minute) {
		t.Fatal("a silent connection was kept")
	}
	conn.RestartSignInClock()
	if conn.signInOverdue(time.Minute) {
		t.Fatal("a player waiting in line was cut off")
	}
}

func TestPasswordTextsStayOutOfTheLog(t *testing.T) {
	const proof = "e10adc3949ba59abbe56e057f20f883e"
	for method, args := range map[string][]interface{}{"unlockMoney": {proof}, "dropItem": {float64(7), proof}, "addMail": {"Lan", map[string]interface{}{"text": "Chào"}, proof}} {
		if got := loggedArgs(method, args); strings.Contains(got, proof) || !strings.Contains(got, "[hidden]") {
			t.Fatalf("%s is logged as %q", method, got)
		}
	}
	if got := loggedArgs("useItem", []interface{}{float64(1), "100"}); got != "[1 100]" {
		t.Fatalf("other arguments changed: %q", got)
	}
}
