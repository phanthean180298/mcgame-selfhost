// Checks reported positions against walking speed. The Flash client reports where the player stands,
// at the start and at the end of a walk, so a step may cover what can be walked since the last report.
// A small reserve allows for network delay; it is spent by early reports and grows back with time.
package rtmp

import (
	"math"
	"time"
)

const (
	walkSpeed   = 400.0
	walkReserve = 200.0
	GateReach   = 250.0
)

type walkState struct {
	at      time.Time
	reserve float64
}

func (c *Connection) Walk(fromX, fromY, toX, toY int) bool {
	c.mutex.Lock()
	defer c.mutex.Unlock()
	now := time.Now()
	if c.walk.at.IsZero() {
		c.walk = walkState{at: c.openedAt, reserve: walkReserve}
	}
	left := c.walk.reserve + walkSpeed*now.Sub(c.walk.at).Seconds() - math.Hypot(float64(toX-fromX), float64(toY-fromY))
	if left < 0 {
		return false
	}
	c.walk = walkState{at: now, reserve: min(left, walkReserve)}
	return true
}

func (c *Connection) CanReach(fromX, fromY, toX, toY int, reach float64) bool {
	c.mutex.RLock()
	defer c.mutex.RUnlock()
	since := c.walk.at
	if since.IsZero() {
		since = c.openedAt
	}
	return math.Hypot(float64(toX-fromX), float64(toY-fromY)) <= reach+walkSpeed*time.Since(since).Seconds()
}
