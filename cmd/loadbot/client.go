// One browser connection: requests with the time until their reply, and events in between.
package main

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"time"

	"mcgame-server/internal/presentation/play"

	"github.com/coder/websocket"
)

const (
	replyTimeout = 15 * time.Second
	maxMessage   = 4 << 20
	password     = "loadtest"
	askAgainIn   = 5 * time.Second
)

var errRefused = errors.New("refused")

type message struct {
	ReplyTo int             `json:"replyTo"`
	OK      bool            `json:"ok"`
	Event   string          `json:"event"`
	Data    json.RawMessage `json:"data"`
	Error   struct {
		Code string `json:"code"`
	} `json:"error"`
}

type client struct {
	socket  *websocket.Conn
	stats   *stats
	nextID  int
	replies chan message
	events  chan message
	broken  chan struct{}
}

func dial(ctx context.Context, address string, s *stats) (*client, error) {
	socket, _, err := websocket.Dial(ctx, "ws://"+address+"/play", nil)
	if err != nil {
		return nil, err
	}
	socket.SetReadLimit(maxMessage)
	c := &client{socket: socket, stats: s, replies: make(chan message, 1), events: make(chan message, 64), broken: make(chan struct{})}
	go c.read(ctx)
	return c, nil
}

func (c *client) read(ctx context.Context) {
	defer close(c.broken)
	for {
		_, raw, err := c.socket.Read(ctx)
		if err != nil {
			return
		}
		c.stats.received(len(raw))
		var m message
		if json.Unmarshal(raw, &m) != nil {
			c.stats.failed("unreadable message")
			continue
		}
		if m.Event == "" {
			select {
			case c.replies <- m:
			default:
				c.stats.failed("reply nobody waited for")
			}
			continue
		}
		switch m.Event {
		case "world.actor_moved":
			var moved play.ActorMoved
			if json.Unmarshal(m.Data, &moved) == nil && moved.Instant {
				select {
				case c.events <- m:
				default:
				}
			}
		case "battle.started", "battle.round", "world.entered", "self.changed", "session.ended":
			select {
			case c.events <- m:
			default:
			}
		}
	}
}

func (c *client) ask(ctx context.Context, op string, data any) (json.RawMessage, string, error) {
	c.nextID++
	raw, err := json.Marshal(map[string]any{"id": c.nextID, "op": op, "data": data})
	if err != nil {
		return nil, "", err
	}
	started := time.Now()
	if err := c.socket.Write(ctx, websocket.MessageText, raw); err != nil {
		return nil, "", err
	}
	deadline := time.NewTimer(replyTimeout)
	defer deadline.Stop()
	for {
		select {
		case m := <-c.replies:
			if m.ReplyTo != c.nextID {
				continue
			}
			c.stats.answered(op, time.Since(started), m.Error.Code)
			return m.Data, m.Error.Code, nil
		case <-deadline.C:
			c.stats.failed(op + ": no reply")
			return nil, "", fmt.Errorf("%s: no reply", op)
		case <-c.broken:
			return nil, "", errors.New("connection closed")
		case <-ctx.Done():
			return nil, "", ctx.Err()
		}
	}
}

func (c *client) signIn(ctx context.Context, number int) (play.CharacterList, error) {
	var list play.CharacterList
	if _, code, err := c.ask(ctx, "session.hello", play.HelloRequest{Protocol: play.ProtocolVersion}); err != nil || code != "" {
		return list, fmt.Errorf("%w: hello %s %v", errRefused, code, err)
	}
	request := play.SignInRequest{Username: accountName(number), Password: password, TakeOver: true}
	raw, code, err := c.ask(ctx, "session.sign_in", request)
	for err == nil && code == string(play.CodeServerFull) && ctx.Err() == nil {
		pause(ctx, askAgainIn)
		raw, code, err = c.ask(ctx, "session.sign_in", request)
	}
	if err != nil || code != "" {
		return list, fmt.Errorf("%w: sign in %s %v", errRefused, code, err)
	}
	return list, json.Unmarshal(raw, &list)
}

func accountName(number int) string { return fmt.Sprintf("load%05d", number) }

func (c *client) close() { _ = c.socket.CloseNow() }
