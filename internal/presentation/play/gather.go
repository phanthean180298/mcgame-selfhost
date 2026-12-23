// Gathers the small messages about other players walking into fewer network writes. On a busy map
// they are most of what the server sends, and each write costs more than the message itself. A walk
// message waits at most gatherTime; any other message sends everything at once, in order.
package play

import (
	"context"
	"net"
	"sync"
	"time"
)

const (
	gatherTime = 50 * time.Millisecond
	gatherSize = 32 << 10
)

type gatheringKey struct{}

type gatheringListener struct{ net.Listener }

func (l gatheringListener) Accept() (net.Conn, error) {
	conn, err := l.Listener.Accept()
	if err != nil {
		return nil, err
	}
	return &gatheringConn{Conn: conn}, nil
}

type gatheringConn struct {
	net.Conn
	mu      sync.Mutex
	waiting []byte
	gather  bool
}

func rememberConn(ctx context.Context, conn net.Conn) context.Context {
	if gathering, ok := conn.(*gatheringConn); ok {
		return context.WithValue(ctx, gatheringKey{}, gathering)
	}
	return ctx
}

func gatheringOf(ctx context.Context) *gatheringConn {
	conn, _ := ctx.Value(gatheringKey{}).(*gatheringConn)
	return conn
}

func (c *gatheringConn) Write(data []byte) (int, error) {
	c.mu.Lock()
	defer c.mu.Unlock()
	if !c.gather && len(c.waiting) == 0 {
		return c.Conn.Write(data)
	}
	c.waiting = append(c.waiting, data...)
	if c.gather && len(c.waiting) < gatherSize {
		return len(data), nil
	}
	return len(data), c.sendWaiting()
}

func (c *gatheringConn) sendWaiting() error {
	if len(c.waiting) == 0 {
		return nil
	}
	_ = c.Conn.SetWriteDeadline(time.Now().Add(writeTimeout))
	_, err := c.Conn.Write(c.waiting)
	_ = c.Conn.SetWriteDeadline(time.Time{})
	c.waiting = c.waiting[:0]
	return err
}

func (c *gatheringConn) setGather(on bool) {
	if c == nil {
		return
	}
	c.mu.Lock()
	defer c.mu.Unlock()
	c.gather = on
}

func (c *gatheringConn) flush() error {
	if c == nil {
		return nil
	}
	c.mu.Lock()
	defer c.mu.Unlock()
	c.gather = false
	return c.sendWaiting()
}
