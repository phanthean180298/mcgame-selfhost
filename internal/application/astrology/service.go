// Open-sourced by BaoLT

// Natural energy panel: pick lit elements, complete formulas, earn natural energy.
// A cycle runs from noon to noon: 12 free picks and 10 free refreshes, then gold. The lit elements stay over a new cycle.
// The panel gives formulas to the whole server; here every character draws their own, so nobody can hand them out.
package astrology

import (
	"context"
	"errors"
	"math/rand/v2"
	"slices"
	"sync"
	"time"

	domainchar "mcgame-server/internal/domain/character"
	domainfeature "mcgame-server/internal/domain/statfeature"

	"go.uber.org/zap"
)

const (
	MaxPickTimes    = 12
	MaxRefreshTimes = 10
	MaxCollected    = 4
	CandidateCount  = 3
	MinStarSid      = 1
	MaxStarSid      = 12
	NpPntPerPick    = 12
	MinLevel        = 70
	paidStepGold    = 5
	cycleStart      = 12 * time.Hour
)

var (
	ErrInvalidPickIndex = errors.New("invalid star pick index")
	ErrNotEnoughGold    = errors.New("not enough gold")
	ErrLevelTooLow      = errors.New("level too low")
	ErrFormulaShown     = errors.New("formula is already shown")
)

type AstrologicState struct {
	Cycle          string
	StarsCollected []int
	StarsToPick    []int
	PickCount      int
	RefreshCount   int
	BuyPickCount   int
	Formulas       [][]int
	Shown          []int
	Completed      []int
}

type FormulaAward struct {
	Aid     int
	Fid     int
	Formula []int
	Mult    int
	Points  int
	Stars   []int
}

type Result struct {
	State   *AstrologicState
	Char    *domainchar.Character
	Award   *FormulaAward
	Points  int
	Formula []int
	Paid    bool
}

type Service struct {
	repo        domainfeature.Repository
	charRepo    domainchar.Repository
	logger      *zap.Logger
	playerLocks sync.Map
	now         func() time.Time
}

func NewService(repo domainfeature.Repository, charRepo domainchar.Repository, logger *zap.Logger) *Service {
	if logger == nil {
		logger = zap.NewNop()
	}
	return &Service{repo: repo, charRepo: charRepo, logger: logger, now: time.Now}
}

func (s *Service) playerLock(charID int64) *sync.Mutex {
	v, _ := s.playerLocks.LoadOrStore(charID, &sync.Mutex{})
	return v.(*sync.Mutex)
}

func (state *AstrologicState) FreePicks() int { return max(MaxPickTimes-state.PickCount, 0) }

func (state *AstrologicState) FreeRefreshes() int { return max(MaxRefreshTimes-state.RefreshCount, 0) }

func (state *AstrologicState) ShownFormula(fid int) []int {
	if fid < 0 || fid >= len(state.Formulas) || !slices.Contains(state.Shown, fid) {
		return nil
	}
	return state.Formulas[fid]
}

func (state *AstrologicState) show(fid int) {
	if !slices.Contains(state.Shown, fid) {
		state.Shown = append(state.Shown, fid)
	}
}

func (state *AstrologicState) startCycle(cycle string) {
	*state = AstrologicState{Cycle: cycle, StarsToPick: state.StarsToPick, Formulas: drawFormulas()}
	if len(state.StarsToPick) != CandidateCount {
		state.StarsToPick = rollCandidates()
	}
}

func (s *Service) load(ctx context.Context, charID int64) (*AstrologicState, error) {
	states, err := s.repo.ListCharacterFeatureStates(ctx, charID)
	if err != nil {
		return nil, err
	}
	state := &AstrologicState{}
	for _, st := range states {
		if st != nil && st.FeatureKey == domainfeature.FeatureMagicArray {
			state = decodeState(st.State)
		}
	}
	cycle := s.now().Add(-cycleStart).Format(time.DateOnly)
	if state.Cycle == cycle && len(state.Formulas) == len(formulaLengths) {
		return state, nil
	}
	state.startCycle(cycle)
	return state, s.save(ctx, charID, state)
}

func (s *Service) save(ctx context.Context, charID int64, state *AstrologicState) error {
	return s.repo.UpsertCharacterFeatureState(ctx, &domainfeature.CharacterFeatureState{
		CharacterID: charID,
		FeatureKey:  domainfeature.FeatureMagicArray,
		State:       encodeState(state),
	})
}

func (s *Service) change(ctx context.Context, charID int64, act func(*Result) (int64, error)) (*Result, error) {
	mu := s.playerLock(charID)
	mu.Lock()
	defer mu.Unlock()

	state, err := s.load(ctx, charID)
	if err != nil {
		return nil, err
	}
	char, err := s.charRepo.FindByID(ctx, charID)
	if err != nil {
		return nil, err
	}
	if char.Level < MinLevel {
		return nil, ErrLevelTooLow
	}
	result := &Result{State: state, Char: char}
	cost, err := act(result)
	if err != nil {
		return nil, err
	}
	if cost > char.Gold {
		return nil, ErrNotEnoughGold
	}
	result.Paid = cost > 0
	char.Gold -= cost
	if result.Points > 0 {
		if err := char.AddCurrency(domainchar.CurrencyNpPoint, result.Points); err != nil {
			return nil, err
		}
	}
	if result.Paid || result.Points > 0 {
		if err := s.charRepo.Update(ctx, char); err != nil {
			return nil, err
		}
	}
	if err := s.save(ctx, charID, state); err != nil {
		s.logger.Error("astrology: character changed but panel not saved", zap.Int64("char_id", charID), zap.Int64("gold", cost), zap.Int("points", result.Points), zap.Error(err))
		return nil, err
	}
	return result, nil
}

func (s *Service) Open(ctx context.Context, charID int64) (*AstrologicState, error) {
	mu := s.playerLock(charID)
	mu.Lock()
	defer mu.Unlock()
	return s.load(ctx, charID)
}

func (s *Service) RefreshStars(ctx context.Context, charID int64) (*Result, error) {
	return s.change(ctx, charID, func(result *Result) (int64, error) {
		state := result.State
		free := state.FreeRefreshes() > 0
		state.StarsToPick = rollCandidates()
		if free {
			state.RefreshCount++
			return 0, nil
		}
		return paidStepGold, nil
	})
}

func (s *Service) PickStar(ctx context.Context, charID int64, sid int) (*Result, error) {
	return s.change(ctx, charID, func(result *Result) (int64, error) {
		state := result.State
		if !slices.Contains(state.StarsToPick, sid) {
			return 0, ErrInvalidPickIndex
		}
		cost := int64(0)
		if state.FreePicks() > 0 {
			state.PickCount++
		} else {
			cost = int64(paidStepGold + state.BuyPickCount)
			state.BuyPickCount++
		}
		state.StarsCollected = append(state.StarsCollected, sid)
		if extra := len(state.StarsCollected) - MaxCollected; extra > 0 {
			state.StarsCollected = slices.Clone(state.StarsCollected[extra:])
		}
		result.Points = NpPntPerPick
		if award := state.match(); award != nil {
			result.Award = award
			result.Points += award.Points
			state.StarsCollected = award.Stars
			state.Completed = append(state.Completed, award.Fid)
			state.show(award.Fid)
		}
		state.StarsToPick = rollCandidates()
		return cost, nil
	})
}

func (s *Service) LookFormula(ctx context.Context, charID int64, fid int) (*Result, error) {
	return s.change(ctx, charID, func(result *Result) (int64, error) {
		if fid < 0 || fid >= len(result.State.Formulas) {
			return 0, ErrInvalidPickIndex
		}
		if result.State.ShownFormula(fid) != nil {
			return 0, ErrFormulaShown
		}
		result.State.show(fid)
		result.Formula = result.State.Formulas[fid]
		return formulaPrices[fid], nil
	})
}

func rollCandidates() []int {
	stars := rand.Perm(MaxStarSid)[:CandidateCount]
	for i := range stars {
		stars[i] += MinStarSid
	}
	return stars
}
