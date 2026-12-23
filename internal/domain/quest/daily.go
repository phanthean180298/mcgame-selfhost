// How many times a character did each daily activity on a given day.
package quest

import (
	"context"
	"time"
)

type DailyCounts interface {
	Add(ctx context.Context, characterID int64, day time.Time, kind string, step int) (int, error)
	List(ctx context.Context, characterID int64, day time.Time) (map[string]int, error)
	Move(ctx context.Context, characterID int64, day time.Time, kind string, from, to int) (bool, error)
}
