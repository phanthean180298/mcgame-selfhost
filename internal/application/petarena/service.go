// Open-sourced by BaoLT

// Pet arena service handles competitive pet battle use cases.
// Entries and fights are in fights.go, teams in team.go, ranks and the weekly award in week.go. The second arena, for
// ordinary pets only, is the same service with other rules, in wild.go.
// Uses Elo-based rating system for balanced matchmaking.
package petarena

import (
	"context"
	"errors"
	"sync"
	"time"

	"go.uber.org/zap"
	domainchar "mcgame-server/internal/domain/character"
	"mcgame-server/internal/domain/pet"
	"mcgame-server/internal/domain/petarena"
	pkgerrors "mcgame-server/pkg/errors"
)

type Service struct {
	booster   FighterBooster
	arenaRepo petarena.Repository
	petRepo   pet.Repository
	charRepo  CharacterRepository
	simulator *petarena.BattleSimulator
	stage     petarena.Stage
	logger    *zap.Logger
	config    *petarena.ArenaConfig
	now       func() time.Time
	mu        sync.Mutex
	week      string
	rules     rules
}

type CharacterRepository interface {
	FindByID(ctx context.Context, id int64) (*domainchar.Character, error)
}

func NewService(arenaRepo petarena.Repository, petRepo pet.Repository, logger *zap.Logger) *Service {
	return newService(arenaRepo, petRepo, logger, petarena.DefaultArenaConfig(), rules{currency: domainchar.CurrencyPetArena, awards: groupAwards})
}

func newService(arenaRepo petarena.Repository, petRepo pet.Repository, logger *zap.Logger, config *petarena.ArenaConfig, rules rules) *Service {
	return &Service{
		arenaRepo: arenaRepo,
		petRepo:   petRepo,
		simulator: petarena.NewBattleSimulator(),
		logger:    logger,
		config:    config,
		now:       time.Now,
		rules:     rules,
	}
}

func (s *Service) SetCharacterRepository(repo CharacterRepository) {
	s.charRepo = repo
}

func (s *Service) SetStage(stage petarena.Stage) {
	s.stage = stage
}

func (s *Service) SetBattlePet(ctx context.Context, charID int64, petID int64) error {
	p, err := s.petRepo.FindByID(ctx, petID)
	if err != nil {
		return err
	}
	if p.CharacterID != charID {
		return pkgerrors.ErrNotFound
	}

	ranking, err := s.arenaRepo.GetOrCreateRanking(ctx, charID, s.config.Season)
	if err != nil {
		return err
	}

	ranking.PetID = &petID
	return s.arenaRepo.SaveRanking(ctx, ranking)
}

func (s *Service) GetBattleHistory(ctx context.Context, charID int64) ([]*petarena.ArenaBattle, error) {
	return s.arenaRepo.GetBattleHistory(ctx, charID, 20)
}

func (s *Service) GetBattle(ctx context.Context, battleID int64) (*petarena.ArenaBattle, error) {
	return s.arenaRepo.GetBattle(ctx, battleID)
}

func (s *Service) GetConfig() *petarena.ArenaConfig {
	return s.config
}

func (s *Service) GetActivityInfo(ctx context.Context) map[string]interface{} {
	return map[string]interface{}{
		"season":       s.config.Season,
		"isActive":     true,
		"seasonEnd":    time.Now().AddDate(0, 1, 0).Unix(),
		"seasonStart":  time.Now().AddDate(0, -1, 0).Unix(),
		"refreshHours": s.config.TicketRefreshHours,
	}
}

func (s *Service) GetSystemMessages(ctx context.Context) []map[string]interface{} {
	return []map[string]interface{}{
		{
			"id":      1,
			"type":    "announcement",
			"message": "Pet Arena Season " + string(rune('0'+s.config.Season)) + " is now active!",
			"time":    time.Now().Unix(),
		},
	}
}

func (s *Service) GetPetFightConfig(ctx context.Context, charID int64, configKey string) (map[string]interface{}, error) {
	if s.arenaRepo == nil {
		return map[string]interface{}{}, nil
	}

	config, err := s.arenaRepo.GetFightConfig(ctx, charID, configKey)
	if err != nil {
		if errors.Is(err, pkgerrors.ErrNotFound) {
			return map[string]interface{}{}, nil
		}
		return nil, err
	}
	if config == nil || config.ConfData == nil {
		return map[string]interface{}{}, nil
	}
	return config.ConfData, nil
}

func (s *Service) SavePetFightConfig(ctx context.Context, charID int64, configKey string, confData map[string]interface{}) error {
	if s.arenaRepo == nil {
		return pkgerrors.ErrSystemError
	}

	config := &petarena.FightConfig{
		CharacterID: charID,
		ConfigKey:   configKey,
		ConfData:    confData,
	}
	if team, ok := confData[duelTeam].(map[string]interface{}); ok {
		config.ConfData = map[string]interface{}{duelTeam: petarena.CleanTeam(team, firstPlace, lastPlace)}
	}
	return s.arenaRepo.SaveFightConfig(ctx, config)
}

func firstConfiguredPetID(confData map[string]interface{}) int64 {
	if len(confData) == 0 {
		return 0
	}
	for _, key := range []string{"5", "6", "7", "8", "9"} {
		raw, ok := confData[key]
		if !ok {
			continue
		}
		entry, ok := raw.(map[string]interface{})
		if !ok {
			continue
		}
		switch pid := entry["pid"].(type) {
		case float64:
			if int64(pid) > 0 {
				return int64(pid)
			}
		case int64:
			if pid > 0 {
				return pid
			}
		case int:
			if pid > 0 {
				return int64(pid)
			}
		}
	}
	return 0
}
