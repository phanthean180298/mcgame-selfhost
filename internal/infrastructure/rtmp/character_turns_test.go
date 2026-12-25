package rtmp

import (
	"sync"
	"testing"
	"time"
)

func playerConnection(t *testing.T, dispatcher *RPCDispatcher, characterID string) *Connection {
	conn := newTestConnection(t, dispatcher)
	conn.SetCharacter(characterID)
	return conn
}

func TestDispatcher_TwoConnectionsOfOneCharacterCannotSpendTwice(t *testing.T) {
	dispatcher := newTestDispatcher(t)
	coins, sold := 100, 0
	dispatcher.Register("spendAll", func(*RPCContext, []interface{}) (interface{}, error) {
		if seen := coins; seen >= 100 {
			time.Sleep(time.Millisecond)
			coins = seen - 100
			sold++
		}
		return nil, nil
	})

	var calls sync.WaitGroup
	for range 50 {
		calls.Add(1)
		go func() {
			defer calls.Done()
			_, _ = dispatcher.Dispatch(playerConnection(t, dispatcher, "7"), "spendAll", nil)
		}()
	}
	calls.Wait()

	if sold != 1 || coins != 0 {
		t.Fatalf("sold %d times, %d coins left, want one sale and no coins", sold, coins)
	}
	if left := len(dispatcher.turns.turns); left != 0 {
		t.Fatalf("%d turns are kept after the calls", left)
	}
}

func TestDispatcher_OtherCharactersDoNotWait(t *testing.T) {
	dispatcher := newTestDispatcher(t)
	started, release := make(chan struct{}), make(chan struct{})
	dispatcher.Register("slow", func(*RPCContext, []interface{}) (interface{}, error) {
		close(started)
		<-release
		return nil, nil
	})
	dispatcher.Register("quick", func(*RPCContext, []interface{}) (interface{}, error) { return nil, nil })
	go func() { _, _ = dispatcher.Dispatch(playerConnection(t, dispatcher, "7"), "slow", nil) }()
	<-started
	defer close(release)

	done := make(chan struct{})
	go func() {
		_, _ = dispatcher.Dispatch(playerConnection(t, dispatcher, "8"), "quick", nil)
		close(done)
	}()
	select {
	case <-done:
	case <-time.After(5 * time.Second):
		t.Fatal("a call of another character waited")
	}
}

func TestDispatcher_ACrashedCallDoesNotHoldTheTurn(t *testing.T) {
	dispatcher := newTestDispatcher(t)
	dispatcher.Register("crash", func(*RPCContext, []interface{}) (interface{}, error) { panic("broken") })
	for range 2 {
		if _, err := dispatcher.Dispatch(playerConnection(t, dispatcher, "7"), "crash", nil); err == nil {
			t.Fatal("a crashed call must return an error")
		}
	}
}
