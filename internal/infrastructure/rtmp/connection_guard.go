// Limits on the game port: open connections in total and per address, new connections per address in
// ten seconds, time for the handshake, time for one write and time to sign in. An address can hold
// many players (an internet cafe, a mobile network), so its limits are wide.
package rtmp

import (
	"net"
	"sync"
	"time"

	"mcgame-server/internal/infrastructure/config"
)

const (
	refusedFull      = "server_full"
	refusedAddress   = "address_full"
	refusedTooFast   = "address_too_fast"
	refusedNoAddress = "no_address"

	newConnectionWindow = 10 * time.Second
	maxTrackedAddresses = 50_000
)

type addressUse struct {
	open    int
	started time.Time
	opened  int
}

type connectionGuard struct {
	config    config.RTMPConfig
	now       func() time.Time
	mu        sync.Mutex
	open      int
	addresses map[string]*addressUse
}

func newConnectionGuard(cfg config.RTMPConfig) *connectionGuard {
	return &connectionGuard{config: cfg, now: time.Now, addresses: map[string]*addressUse{}}
}

func (g *connectionGuard) admit(conn net.Conn) (*guardedConn, string) {
	address, _, err := net.SplitHostPort(conn.RemoteAddr().String())
	if err != nil {
		return nil, refusedNoAddress
	}
	if refused := g.take(address); refused != "" {
		return nil, refused
	}
	if g.config.HandshakeTimeout > 0 {
		_ = conn.SetReadDeadline(g.now().Add(g.config.HandshakeTimeout))
	}
	return &guardedConn{Conn: conn, writeTimeout: g.config.WriteTimeout, release: func() { g.release(address) }}, ""
}

func (g *connectionGuard) take(address string) string {
	g.mu.Lock()
	defer g.mu.Unlock()
	now := g.now()
	if g.config.MaxConnections > 0 && g.open >= g.config.MaxConnections {
		return refusedFull
	}
	use := g.addresses[address]
	if use == nil {
		g.forgetIdle(now)
		use = &addressUse{started: now}
		g.addresses[address] = use
	}
	if now.Sub(use.started) >= newConnectionWindow {
		use.started, use.opened = now, 0
	}
	if limit := g.config.MaxPerIP; limit > 0 {
		if use.open >= limit {
			return refusedAddress
		}
		if use.opened >= limit {
			return refusedTooFast
		}
	}
	g.open++
	use.open++
	use.opened++
	return ""
}

func (g *connectionGuard) forgetIdle(now time.Time) {
	if len(g.addresses) < maxTrackedAddresses {
		return
	}
	for address, use := range g.addresses {
		if use.open == 0 && now.Sub(use.started) >= newConnectionWindow {
			delete(g.addresses, address)
		}
	}
}

func (g *connectionGuard) release(address string) {
	g.mu.Lock()
	defer g.mu.Unlock()
	g.open--
	use := g.addresses[address]
	if use == nil {
		return
	}
	use.open--
	if use.open <= 0 && g.now().Sub(use.started) >= newConnectionWindow {
		delete(g.addresses, address)
	}
}

type guardedConn struct {
	net.Conn
	writeTimeout time.Duration
	once         sync.Once
	release      func()
}

func (c *guardedConn) Write(p []byte) (int, error) {
	if c.writeTimeout > 0 {
		if err := c.Conn.SetWriteDeadline(time.Now().Add(c.writeTimeout)); err != nil {
			return 0, err
		}
	}
	return c.Conn.Write(p)
}

func (c *guardedConn) Close() error {
	c.once.Do(c.release)
	return c.Conn.Close()
}

func (c *guardedConn) handshakeDone() {
	_ = c.Conn.SetReadDeadline(time.Time{})
}

func (c *Connection) signInOverdue(limit time.Duration) bool {
	c.mutex.RLock()
	defer c.mutex.RUnlock()
	return limit > 0 && c.netConn != nil && c.session.AccountID == "" && time.Since(c.openedAt) > limit
}

func (c *Connection) RestartSignInClock() {
	c.mutex.Lock()
	defer c.mutex.Unlock()
	c.openedAt = time.Now()
}
