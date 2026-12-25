package auth

import (
	"context"
	"testing"
	"time"

	"mcgame-server/internal/infrastructure/rtmp"

	"go.uber.org/zap"
)

type signOuts struct{ away []time.Duration }

func (s *signOuts) SignOut(_ context.Context, _ int64, away time.Duration) error {
	s.away = append(s.away, away)
	return nil
}

func TestLeavingIsWrittenOnceForEachStay(t *testing.T) {
	conn, written := &rtmp.Connection{}, &signOuts{}
	RecordSignOut(context.Background(), written, conn, 7, zap.NewNop())
	if len(written.away) != 0 {
		t.Fatal("somebody who never entered was written")
	}
	conn.SetOfflineSeconds(3600)
	RecordSignOut(context.Background(), written, conn, 7, zap.NewNop())
	RecordSignOut(context.Background(), written, conn, 7, zap.NewNop())
	if len(written.away) != 1 || written.away[0] != time.Hour {
		t.Fatalf("written %v, want one hour once", written.away)
	}
}
