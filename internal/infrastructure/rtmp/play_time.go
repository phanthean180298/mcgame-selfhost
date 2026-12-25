// What the play time counter needs from the server: a word to a player and the end of their day.
// The number sent with onKickChar tells the browser gateway why the session ended.
package rtmp

import (
	"errors"

	pkgerrors "mcgame-server/pkg/errors"
)

const (
	kickedElsewhere int64 = 1
	KickedPlayTime  int64 = 3
)

func (s *Server) TellAccount(accountID, text string) {
	if conn := s.GetConnectionByAccountID(accountID); conn != nil {
		_ = conn.SendCallback("onSystemMidMsgOrNote", text)
	}
}

func (s *Server) EndPlayTime(accountID string) {
	s.disconnectAccount(accountID, 0, KickedPlayTime, "play time of today is used up")
}

func isShutOut(err error) bool {
	return errors.Is(err, pkgerrors.ErrAccountBanned) || errors.Is(err, pkgerrors.ErrAddressBlocked) || errors.Is(err, pkgerrors.ErrTooManyAttempts) ||
		errors.Is(err, pkgerrors.ErrPlayTimeOver) || errors.Is(err, pkgerrors.ErrIdentityRequired)
}
