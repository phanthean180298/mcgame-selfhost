// Open-sourced by BaoLT

// Achievement repository ports. Facts are numbers read from saved state ("level", "pet_kinds:6"). Counts are what
// happened and is saved nowhere else ("kill" of creature 144). AddCounts adds, but the kinds "best.…" keep the
// highest number and the kind "req" keeps the first one, the time a requirement was met.
package achievement

import (
	"context"
	"time"
)

type Count struct {
	Kind    string `json:"kind"`
	Subject int64  `json:"subject"`
	N       int64  `json:"n"`
}

type Repository interface {
	GetProgressByCharacter(ctx context.Context, characterID int64) ([]*Progress, error)
	Facts(ctx context.Context, characterID int64) (map[string]int64, error)
	Counts(ctx context.Context, characterID int64) ([]Count, error)
	AddCounts(ctx context.Context, characterID int64, counts []Count, oldestDay int64) error
	Finish(ctx context.Context, characterID int64, achievementIDs []int, at time.Time) ([]int, error)
	SetClaimed(ctx context.Context, characterID, achievementID int64, claimed bool) (bool, error)
}
