// Writes when a character left, once for each stay in the game, at sign-out and when the connection is lost.
package auth

import (
	"context"
	"time"

	"mcgame-server/internal/infrastructure/rtmp"

	"go.uber.org/zap"
)

type signOutRecorder interface {
	SignOut(ctx context.Context, characterID int64, unclaimedAway time.Duration) error
}

func RecordSignOut(ctx context.Context, characters signOutRecorder, conn *rtmp.Connection, characterID int64, log *zap.Logger) {
	away, known := conn.TakeUnclaimedAway()
	if !known {
		return
	}
	if err := characters.SignOut(ctx, characterID, away); err != nil {
		log.Warn("Moment of leaving not written", zap.Int64("character_id", characterID), zap.Error(err))
	}
}
