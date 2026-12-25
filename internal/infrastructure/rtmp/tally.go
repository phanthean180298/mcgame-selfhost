// Open-sourced by BaoLT

// Lets a handler count something for the achievements of the caller, without knowing who keeps the counters.
// Counter does the same for players who are not the caller; an empty one counts nothing.
package rtmp

import "strconv"

type Tally interface {
	Count(characterID int64, kind string, subject, n int64)
	CountToday(characterID int64, kind string, n int64)
}

func (d *RPCDispatcher) SetTally(tally Tally) {
	d.tally = tally
}

func (c *RPCContext) Count(kind string, subject, n int64) {
	if id, ok := c.tallied(); ok {
		c.tally.Count(id, kind, subject, n)
	}
}

func (c *RPCContext) CountToday(kind string, n int64) {
	if id, ok := c.tallied(); ok {
		c.tally.CountToday(id, kind, n)
	}
}

func (c *RPCContext) tallied() (int64, bool) {
	if c.tally == nil {
		return 0, false
	}
	id, err := strconv.ParseInt(c.CharacterID, 10, 64)
	return id, err == nil
}

type Counter struct {
	tally Tally
}

func NewCounter(tally Tally) Counter {
	return Counter{tally: tally}
}

func (c Counter) Count(characterID int64, kind string, subject, n int64) {
	if c.tally != nil {
		c.tally.Count(characterID, kind, subject, n)
	}
}
