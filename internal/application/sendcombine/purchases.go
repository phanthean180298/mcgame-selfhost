// How many times a character bought each bundle ("Sao Lấp Lánh"). The count is stored, so the limit holds after a
// restart, and it is raised before anything is given: two purchases at once cannot both take the last one.
package sendcombine

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"

	"mcgame-server/internal/domain/activity"
)

const stateKey = "send_combine"

var (
	ErrLimit = errors.New("bundle bought as often as allowed")
	ErrRetry = errors.New("bundle purchases changed at the same time")
)

type Purchases struct {
	states activity.States
}

func NewPurchases(states activity.States) *Purchases {
	return &Purchases{states: states}
}

func (p *Purchases) load(ctx context.Context, charID int64) (int, map[string]int, error) {
	counts := map[string]int{}
	version, raw, err := p.states.Get(ctx, charID, stateKey)
	if err != nil {
		return 0, nil, fmt.Errorf("load bundle purchases: %w", err)
	}
	if len(raw) > 0 {
		if err := json.Unmarshal(raw, &counts); err != nil {
			return 0, nil, fmt.Errorf("read bundle purchases: %w", err)
		}
	}
	return version, counts, nil
}

func (p *Purchases) Counts(ctx context.Context, charID int64) (map[string]int, error) {
	_, counts, err := p.load(ctx, charID)
	return counts, err
}

func (p *Purchases) Take(ctx context.Context, charID int64, bundle string, limit int) (int, error) {
	return p.change(ctx, charID, bundle, 1, limit)
}

func (p *Purchases) GiveBack(ctx context.Context, charID int64, bundle string) error {
	_, err := p.change(ctx, charID, bundle, -1, 0)
	return err
}

func (p *Purchases) change(ctx context.Context, charID int64, bundle string, step, limit int) (int, error) {
	version, counts, err := p.load(ctx, charID)
	if err != nil {
		return 0, err
	}
	bought := counts[bundle]
	if step > 0 && bought >= limit {
		return bought, ErrLimit
	}
	counts[bundle] = max(0, bought+step)
	raw, err := json.Marshal(counts)
	if err != nil {
		return bought, fmt.Errorf("write bundle purchases: %w", err)
	}
	saved, err := p.states.Save(ctx, charID, stateKey, version, raw)
	if err != nil {
		return bought, fmt.Errorf("save bundle purchases: %w", err)
	}
	if !saved {
		return bought, ErrRetry
	}
	return counts[bundle], nil
}
