package title

import (
	"context"
	"testing"

	domainchar "mcgame-server/internal/domain/character"
	"mcgame-server/internal/gamedata/models"

	"go.uber.org/zap"
)

type titleTables struct{}

func (titleTables) GetTitle(id int) *models.TitleTemplate {
	states := map[int]float64{1: 546, 2: 547, 211: 2481}
	if states[id] == 0 {
		return nil
	}
	return &models.TitleTemplate{ID: int64(id), B: states[id]}
}

func (titleTables) GetBuff(id int) *models.BuffTemplate {
	if id == 546 || id == 2481 {
		return &models.BuffTemplate{ID: int64(id), PercentFlag: 1, Prop1: 1, PropNum1: 3}
	}
	return nil
}

type wornRepo struct {
	titleTestRepo
	worn int
}

func (r *wornRepo) GetActiveTitle(context.Context, int64) (int, error) { return r.worn, nil }

func TestOnlyWornAndTimedTitlesAddToTheNumbers(t *testing.T) {
	hp := domainchar.NormalizeCharacterPropType(1)
	for name, one := range map[string]struct {
		worn  int
		timed []int
		want  float64
	}{"nothing worn": {}, "worn": {worn: 1, want: 3}, "without a state": {worn: 2}, "worn and timed": {worn: 1, timed: []int{211}, want: 6}} {
		service := NewService(&wornRepo{titleTestRepo: titleTestRepo{regularTitles: []int{1, 2}, specialTitles: one.timed}, worn: one.worn}, zap.NewNop())
		service.SetGameDataProvider(titleTables{})
		if got := service.AggregateCharacterStatBonuses(context.Background(), 1).Percent[hp]; got != one.want {
			t.Errorf("%s: %v instead of %v", name, got, one.want)
		}
	}
}
