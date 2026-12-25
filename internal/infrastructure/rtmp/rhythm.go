// Hands the pace of everybody in the game to the watch service and starts counting anew.
package rtmp

import "mcgame-server/internal/domain/watch"

func (s *Server) TakeRhythms() []watch.Player {
	players := make([]watch.Player, 0, s.ConnectionCount())
	s.sessions.Range(func(_, value any) bool {
		conn, ok := value.(*Connection)
		if !ok {
			return true
		}
		if player := conn.takeRhythm(); player.AccountID != "" {
			player.Address = conn.RemoteIP()
			players = append(players, player)
		}
		return true
	})
	return players
}

func (c *Connection) takeRhythm() watch.Player {
	c.mutex.Lock()
	defer c.mutex.Unlock()
	return watch.Player{AccountID: c.session.AccountID, Window: c.rhythm.Take()}
}
