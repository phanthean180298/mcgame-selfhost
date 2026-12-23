// Carries one browser session over a WebSocket. Game handlers write callbacks to it as they do to
// a Flash connection. Messages leave through one queue in the order they were written; a browser
// that does not keep up is disconnected, so a slow player cannot hold others back.
package play

import (
	"context"
	"encoding/json"
	"errors"
	"sync"
	"time"

	"github.com/coder/websocket"
)

const outgoingQueue = 256

var errClosed = errors.New("the browser connection is closed")

type outgoing struct {
	raw     []byte
	canWait bool
}

type transport struct {
	socket *websocket.Conn
	gather *gatheringConn
	queue  chan outgoing
	closed chan struct{}
	once   sync.Once
	mu     sync.Mutex
	view   view
}

func newTransport(socket *websocket.Conn, gather *gatheringConn, start view) *transport {
	return &transport{socket: socket, gather: gather, queue: make(chan outgoing, outgoingQueue), closed: make(chan struct{}), view: start}
}

func (t *transport) Kind() string { return "websocket" }

func (t *transport) Close() error {
	t.once.Do(func() { close(t.closed) })
	return nil
}

func (t *transport) WriteCommand(_ context.Context, method string, args []any) error {
	t.mu.Lock()
	defer t.mu.Unlock()
	return t.send(t.view.translate(method, args))
}

func (t *transport) send(events []event) error {
	for _, e := range events {
		if err := t.enqueue(map[string]any{"event": e.name, "data": e.data}, e.name == "world.actor_moved"); err != nil {
			return err
		}
	}
	return nil
}

func (t *transport) WriteCommandSync(ctx context.Context, method string, args []any) error {
	return t.WriteCommand(ctx, method, args)
}

func (t *transport) WriteResult(context.Context, int64, any) error  { return nil }
func (t *transport) WriteError(context.Context, int64, error) error { return nil }

func (t *transport) update(change func(*view)) {
	t.mu.Lock()
	defer t.mu.Unlock()
	change(&t.view)
}

func (t *transport) push(message any) error { return t.enqueue(message, false) }

func (t *transport) enqueue(message any, canWait bool) error {
	raw, err := json.Marshal(message)
	if err != nil {
		return err
	}
	select {
	case <-t.closed:
		return errClosed
	case t.queue <- outgoing{raw: raw, canWait: canWait}:
		return nil
	default:
		_ = t.Close()
		return errClosed
	}
}

func (t *transport) writeLoop(ctx context.Context) {
	defer t.socket.Close(websocket.StatusNormalClosure, "")
	var gathered <-chan time.Time
	for {
		select {
		case next := <-t.queue:
			if t.write(ctx, next) != nil {
				_ = t.Close()
				return
			}
			switch {
			case !next.canWait:
				gathered = nil
			case gathered == nil:
				gathered = time.After(gatherTime)
			}
		case <-gathered:
			gathered = nil
			if t.gather.flush() != nil {
				_ = t.Close()
				return
			}
		case <-t.closed:
			t.drain(ctx)
			return
		}
	}
}

func (t *transport) drain(ctx context.Context) {
	for {
		select {
		case next := <-t.queue:
			if t.write(ctx, next) != nil {
				return
			}
		default:
			_ = t.gather.flush()
			return
		}
	}
}

func (t *transport) write(ctx context.Context, next outgoing) error {
	t.gather.setGather(next.canWait)
	ctx, cancel := context.WithTimeout(ctx, writeTimeout)
	defer cancel()
	return t.socket.Write(ctx, websocket.MessageText, next.raw)
}
