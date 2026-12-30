package petarena

import (
	"testing"

	apppetarena "mcgame-server/internal/application/petarena"

	"go.uber.org/zap"
)

func TestTheTwoArenasNeverShareCallsOrPoints(t *testing.T) {
	normal := NewHandler(apppetarena.NewService(nil, nil, zap.NewNop()), zap.NewNop())
	wild := NewWildHandler(apppetarena.NewWildService(nil, nil, nil, zap.NewNop()), zap.NewNop())
	if normal.name("onGetEnemies") != "onGetEnemies" || wild.name("onGetEnemies") != "onGetEnemiesWild" {
		t.Fatalf("calls: %s and %s", normal.name("onGetEnemies"), wild.name("onGetEnemies"))
	}
	if normal.pointKey() != "paPnt" || wild.pointKey() != "wildPnt" {
		t.Fatalf("points: %s and %s", normal.pointKey(), wild.pointKey())
	}
}
