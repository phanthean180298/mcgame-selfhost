// Open-sourced by BaoLT

// Explorer medal service. The state is stored as info:"<level>|<score>|<progress>" in the generic
// character feature store, next to the parser the login data uses.
//
// Both buttons fill the progress of the next level, as the tips of the panel say. Explorer points are spent
// up to what the level still needs; when they are too few, all of them go into the progress. Gold adds its
// own points. A full bar gives the level and the rest is kept. At level 100 the calls are refused.
package explorermedal

import (
	"context"
	"errors"
	"fmt"
	"strconv"
	"strings"
	"sync"

	domainfeature "mcgame-server/internal/domain/statfeature"
	"mcgame-server/internal/gamedata"
	"mcgame-server/internal/gamedata/models"
)

const (
	MaxMedalLevel = 100
)

var (
	ErrAtMaxLevel        = errors.New("explorermedal: already at max level")
	ErrInsufficientScore = errors.New("explorermedal: insufficient EMP score")
)

type StateAccessor interface {
	ListCharacterFeatureStates(ctx context.Context, charID int64) ([]*domainfeature.CharacterFeatureState, error)
	UpsertCharacterFeatureState(ctx context.Context, state *domainfeature.CharacterFeatureState) error
}

type Medal struct {
	Level    int
	Score    int
	Progress int
}

type LevelUpResult struct {
	Medal
	PropMap map[string]interface{}
}

type Service struct {
	repo     StateAccessor
	gameData *gamedata.Manager
	mu       sync.Mutex
}

func NewService(repo StateAccessor, gameData *gamedata.Manager) *Service {
	return &Service{repo: repo, gameData: gameData}
}

func (s *Service) GetState(ctx context.Context, charID int64) (Medal, error) {
	states, err := s.repo.ListCharacterFeatureStates(ctx, charID)
	if err != nil {
		return Medal{}, fmt.Errorf("explorermedal: list feature states: %w", err)
	}
	for _, st := range states {
		if st.FeatureKey == domainfeature.FeatureExplorerMedal {
			return parseInfoField(st.State), nil
		}
	}
	return Medal{}, nil
}

func (s *Service) BuildPanelResponse(medal Medal) []interface{} {
	return []interface{}{medal.Level, s.buildCumulativePropMap(medal.Level), medal.Score, medal.Progress}
}

func (s *Service) LevelUp(ctx context.Context, charID int64) (LevelUpResult, error) {
	return s.change(ctx, charID, func(medal Medal) (Medal, error) {
		cost, err := s.nextCost(medal.Level)
		if err != nil {
			return medal, err
		}
		if medal.Score <= 0 {
			return medal, ErrInsufficientScore
		}
		spent := min(medal.Score, max(cost-medal.Progress, 0))
		medal.Score -= spent
		medal.Progress += spent
		return s.settle(medal), nil
	})
}

func (s *Service) AddProgress(ctx context.Context, charID int64, points int) (LevelUpResult, error) {
	return s.change(ctx, charID, func(medal Medal) (Medal, error) {
		if _, err := s.nextCost(medal.Level); err != nil {
			return medal, err
		}
		medal.Progress += points
		return s.settle(medal), nil
	})
}

func (s *Service) AddScore(ctx context.Context, charID int64, points int) error {
	_, err := s.change(ctx, charID, func(medal Medal) (Medal, error) {
		medal.Score += points
		return medal, nil
	})
	return err
}

func (s *Service) nextCost(level int) (int, error) {
	if level >= MaxMedalLevel {
		return 0, ErrAtMaxLevel
	}
	next := s.gameData.GetExplorerMedal(level + 1)
	if next == nil || next.Cost <= 0 {
		return 0, ErrAtMaxLevel
	}
	return int(next.Cost), nil
}

func (s *Service) settle(medal Medal) Medal {
	for {
		cost, err := s.nextCost(medal.Level)
		if err != nil {
			medal.Progress = 0
			return medal
		}
		if medal.Progress < cost {
			return medal
		}
		medal.Level++
		medal.Progress -= cost
	}
}

func (s *Service) change(ctx context.Context, charID int64, edit func(Medal) (Medal, error)) (LevelUpResult, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	medal, err := s.GetState(ctx, charID)
	if err != nil {
		return LevelUpResult{}, err
	}
	medal, err = edit(medal)
	if err != nil {
		return LevelUpResult{}, err
	}
	state := &domainfeature.CharacterFeatureState{
		CharacterID: charID,
		FeatureKey:  domainfeature.FeatureExplorerMedal,
		State:       map[string]interface{}{"info": fmt.Sprintf("%d|%d|%d", medal.Level, medal.Score, medal.Progress)},
	}
	if err := s.repo.UpsertCharacterFeatureState(ctx, state); err != nil {
		return LevelUpResult{}, fmt.Errorf("explorermedal: persist: %w", err)
	}
	return LevelUpResult{Medal: medal, PropMap: s.buildCumulativePropMap(medal.Level)}, nil
}

func (s *Service) buildCumulativePropMap(level int) map[string]interface{} {
	totals := map[int]float64{}
	for i := 1; i <= level; i++ {
		t := s.gameData.GetExplorerMedal(i)
		if t == nil {
			continue
		}
		addTemplateToPropMap(totals, t)
	}
	result := make(map[string]interface{}, len(totals))
	for k, v := range totals {
		result[strconv.Itoa(k)] = v
	}
	return result
}

func addTemplateToPropMap(totals map[int]float64, t *models.ExplorerMedalTemplate) {
	types := []float64{
		t.PropType1, t.PropType2, t.PropType3, t.PropType4,
		t.PropType5, t.PropType6, t.PropType7, t.PropType8,
	}
	nums := []float64{
		t.PropNum1, t.PropNum2, t.PropNum3, t.PropNum4,
		t.PropNum5, t.PropNum6, t.PropNum7, t.PropNum8,
	}
	for i, pt := range types {
		propType := int(pt)
		if propType <= 0 {
			continue
		}
		totals[propType] += nums[i]
	}
}

func parseInfoField(state map[string]interface{}) Medal {
	info, _ := state["info"].(string)
	numbers := [3]int{}
	for i, part := range strings.SplitN(info, "|", len(numbers)) {
		numbers[i], _ = strconv.Atoi(strings.TrimSpace(part))
	}
	return Medal{Level: numbers[0], Score: numbers[1], Progress: numbers[2]}
}
