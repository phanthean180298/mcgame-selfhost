// Writes answers and calls of the server to client-web. Values pass through AMF0 first, so the page
// gets the same shapes as the Flash client: every number a plain number, every record an object.
// A page that reads too slowly is disconnected.
package play

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"math"
	"sync"
	"time"

	"github.com/coder/websocket"
	"github.com/yutopp/go-amf0"

	"mcgame-server/internal/infrastructure/rtmp"
)

const remoteQueue = 1024

type remoteTransport struct {
	socket *websocket.Conn
	queue  chan []byte
	closed chan struct{}
	once   sync.Once
}

func newRemoteTransport(socket *websocket.Conn) *remoteTransport {
	return &remoteTransport{socket: socket, queue: make(chan []byte, remoteQueue), closed: make(chan struct{})}
}

func (t *remoteTransport) Kind() string { return "remote" }

func (t *remoteTransport) Close() error {
	t.once.Do(func() { close(t.closed) })
	return nil
}

func (t *remoteTransport) WriteCommand(_ context.Context, method string, args []any) error {
	values := make([]any, len(args))
	for i, arg := range args {
		value, err := asPageValue(arg)
		if err != nil {
			return fmt.Errorf("%s, argument %d: %w", method, i, err)
		}
		values[i] = value
	}
	return t.enqueue(map[string]any{"call": method, "args": values})
}

func (t *remoteTransport) WriteCommandSync(ctx context.Context, method string, args []any) error {
	return t.WriteCommand(ctx, method, args)
}

func (t *remoteTransport) WriteResult(_ context.Context, id int64, result any) error {
	return t.reply(id, true, result)
}

func (t *remoteTransport) WriteError(_ context.Context, id int64, cause error) error {
	return t.reply(id, false, map[string]any{
		"level":       "error",
		"code":        "NetConnection.Call.Failed",
		"description": rtmp.PublicMessage(cause),
	})
}

func (t *remoteTransport) reply(id int64, ok bool, result any) error {
	value, err := asPageValue(result)
	if err != nil {
		return err
	}
	return t.enqueue(map[string]any{"id": id, "ok": ok, "value": value})
}

func (t *remoteTransport) enqueue(message map[string]any) error {
	raw, err := json.Marshal(message)
	if err != nil {
		return err
	}
	select {
	case <-t.closed:
		return errClosed
	default:
	}
	select {
	case t.queue <- raw:
		return nil
	default:
		_ = t.Close()
		return errClosed
	}
}

func (t *remoteTransport) writeLoop(ctx context.Context) {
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

func (t *remoteTransport) drain(ctx context.Context) {
	ctx, cancel := context.WithTimeout(ctx, writeTimeout)
	defer cancel()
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

func (t *remoteTransport) write(ctx context.Context, raw []byte) error {
	ctx, cancel := context.WithTimeout(ctx, writeTimeout)
	defer cancel()
	return t.socket.Write(ctx, websocket.MessageText, raw)
}

func asPageValue(value any) (any, error) {
	var buffer bytes.Buffer
	if err := amf0.NewEncoder(&buffer).Encode(value); err != nil {
		return nil, fmt.Errorf("encode: %w", err)
	}
	var plain any
	if err := amf0.NewDecoder(&buffer).Decode(&plain); err != nil {
		return nil, fmt.Errorf("decode: %w", err)
	}
	return forJSON(plain), nil
}

func forJSON(value any) any {
	switch v := value.(type) {
	case float64:
		if math.IsNaN(v) || math.IsInf(v, 0) {
			return nil
		}
		return v
	case time.Time:
		return v.UnixMilli()
	case []any:
		list := make([]any, len(v))
		for i, item := range v {
			list[i] = forJSON(item)
		}
		return list
	case map[string]any:
		return fieldsForJSON(v)
	case amf0.ECMAArray:
		return fieldsForJSON(v)
	default:
		return v
	}
}

func fieldsForJSON(fields map[string]any) map[string]any {
	record := make(map[string]any, len(fields))
	for key, item := range fields {
		record[key] = forJSON(item)
	}
	return record
}
