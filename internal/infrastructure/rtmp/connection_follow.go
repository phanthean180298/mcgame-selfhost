// Open-sourced by BaoLT

// The map to which the leader of the group went while this player was in a fight. Zero when nothing is to be caught up.
package rtmp

func (c *Connection) SetLeftBehind(mapID int) { c.leftBehind.Store(int64(mapID)) }

func (c *Connection) LeftBehind() int { return int(c.leftBehind.Load()) }
