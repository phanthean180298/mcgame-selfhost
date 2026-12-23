// Carries one browser session over a WebSocket. Game handlers write callbacks to it as they do to
// a Flash connection. Messages leave through one queue in the order they were written; a browser
// that does not keep up is disconnected, so a slow player cannot hold others back.
package play

import (
	"context"
	"encoding/json"
	"errors"
	"sync"

	"github.com/coder/websocket"
)

const outgoingQueue = 256

var errClosed = errors.New("the browser connection is closed")

type transport struct {
	socket *websocket.Conn
	queue  chan []byte
	closed chan struct{}
	once   sync.Once
	mu     sync.Mutex
	view   view
}

func newTransport(socket *websocket.Conn, start view) *transport {
	return &transport{socket: socket, queue: make(chan []byte, outgoingQueue), closed: make(chan struct{}), view: start}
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
		if err := t.push(map[string]any{"event": e.name, "data": e.data}); err != nil {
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

func (t *transport) push(message any) error {
	raw, err := json.Marshal(message)
	if err != nil {
		return err
	}
	select {
	case <-t.closed:
		return errClosed
	case t.queue <- raw:
		return nil
	default:
		_ = t.Close()
		return errClosed
	}
}

func (t *transport) writeLoop(ctx context.Context) {
	defer t.socket.Close(websocket.StatusNormalClosure, "")
	for {
		select {
		case raw := <-t.queue:
			if t.write(ctx, raw) != nil {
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
		case raw := <-t.queue:
			if t.write(ctx, raw) != nil {
				return
			}
		default:
			return
		}
	}
}

func (t *transport) write(ctx context.Context, raw []byte) error {
	ctx, cancel := context.WithTimeout(ctx, writeTimeout)
	defer cancel()
	return t.socket.Write(ctx, websocket.MessageText, raw)
}
