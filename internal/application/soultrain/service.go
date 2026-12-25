// Open-sourced by BaoLT

// Soul training service implements the trainSoul RPC economy mutation.
// On each invocation it loads current soul progression from the DB,
// turns every mysteryCrystal the character has into soul exp, one to one as the
// help of the original says, but no more than the last level needs, applies level-ups
// while the cumulative exp threshold is met, persists soul state via
// SaveSoulProgression (writing to player.character_progression), and
// returns the updated soulLvl/soulExp pair.
//
// Currency deduction guard: DeductCurrency returns an error when the balance
// is insufficient, so no crystal is spent and no soul state is touched on the
// rejection path. Known forward-path deviation: if chars.Save (the deduction
// persist) succeeds but the subsequent SaveSoulProgression fails, the crystal
// is debited while the soul advancement is not. A future atomic DB function
// covering both mutations in one transaction will close this gap.
//
// FOR-UPDATE semantics: the single-connection-per-player session model means
// competing soul writes from the Flash client are serialised by the connection
// goroutine. Admin-initiated mutations are a known limitation documented as an
// open deviation; a future atomic DB function can close the gap when needed.
package soultrain

import (
	"context"
	"errors"
	"fmt"
	"sync"

	domainchar "mcgame-server/internal/domain/character"
	"mcgame-server/internal/gamedata"
)

var (
	ErrInsufficientCrystal = errors.New("Không đủ Tinh Thạch Thần Bí để luyện hồn")
	ErrMaxSoulLevel        = errors.New("Luyện hồn đã đạt cấp cao nhất")
)

type CharacterAccessor interface {
	GetByID(ctx context.Context, characterID int64) (*domainchar.Character, error)
	Save(ctx context.Context, char *domainchar.Character) error
}

type ProgressionAccessor interface {
	GetSoulProgression(ctx context.Context, charID int64) (soulLevel int, soulExp int64, err error)
	SaveSoulProgression(ctx context.Context, charID int64, soulLevel int, soulExp int64) error
}

type TrainResult struct {
	SoulLvl int
	SoulExp int64
	Spent   int
}

type Service struct {
	chars       CharacterAccessor
	progression ProgressionAccessor
	gameData    *gamedata.Manager
	mu          sync.Mutex
}

func NewService(chars CharacterAccessor, progression ProgressionAccessor, gameData *gamedata.Manager) *Service {
	return &Service{chars: chars, progression: progression, gameData: gameData}
}

func (s *Service) Train(ctx context.Context, charID int64) (TrainResult, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	soulLevel, soulExp, err := s.progression.GetSoulProgression(ctx, charID)
	if err != nil {
		return TrainResult{}, fmt.Errorf("soultrain: load soul progression: %w", err)
	}

	if s.isAtMaxLevel(soulLevel) {
		return TrainResult{}, ErrMaxSoulLevel
	}

	char, err := s.chars.GetByID(ctx, charID)
	if err != nil {
		return TrainResult{}, fmt.Errorf("soultrain: load character: %w", err)
	}
	if char == nil {
		return TrainResult{}, errors.New("soultrain: character not found")
	}

	spent := min(char.MysteryCrystal, s.missingExp(soulExp))
	if spent <= 0 {
		return TrainResult{}, ErrInsufficientCrystal
	}
	if err := char.DeductCurrency(domainchar.CurrencyMysteryCrystal, spent); err != nil {
		return TrainResult{}, ErrInsufficientCrystal
	}

	soulExp += int64(spent)
	soulLevel = s.applyLevelUps(soulLevel, soulExp)

	if err := s.chars.Save(ctx, char); err != nil {
		return TrainResult{}, fmt.Errorf("soultrain: save character currency: %w", err)
	}

	if err := s.progression.SaveSoulProgression(ctx, charID, soulLevel, soulExp); err != nil {
		return TrainResult{}, fmt.Errorf("soultrain: save soul progression: %w", err)
	}

	return TrainResult{
		SoulLvl: soulLevel,
		SoulExp: soulExp,
		Spent:   spent,
	}, nil
}

func (s *Service) applyLevelUps(startLevel int, currentExp int64) int {
	if s.gameData == nil {
		return startLevel
	}
	level := startLevel
	for {
		nextLevel := level + 1
		tmpl := s.gameData.GetSoul(nextLevel)
		if tmpl == nil {
			break
		}
		if currentExp < int64(tmpl.RequireNum) {
			break
		}
		level = nextLevel
	}
	return level
}

func (s *Service) missingExp(soulExp int64) int {
	if s.gameData == nil {
		return 0
	}
	most := int64(0)
	for level := 1; ; level++ {
		tmpl := s.gameData.GetSoul(level)
		if tmpl == nil {
			return int(max(most-soulExp, 0))
		}
		most = max(most, int64(tmpl.RequireNum))
	}
}

func (s *Service) isAtMaxLevel(level int) bool {
	if s.gameData == nil {
		return false
	}
	return s.gameData.GetSoul(level+1) == nil
}
