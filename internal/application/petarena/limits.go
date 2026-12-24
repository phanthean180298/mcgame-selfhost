// Daily limits of the pet arena, as the client's panel states them: twenty fights a day, more up to thirty
// for gold (5 for the first, 5 more for each next one), and a wait of up to ten minutes after a fight that
// gold can end (1 for every 30 seconds left). The day of the count is kept beside the team in the entry.
package petarena

import (
	"context"
	"errors"
	"fmt"
	"time"

	domainchar "mcgame-server/internal/domain/character"
	"mcgame-server/internal/domain/petarena"
	"mcgame-server/internal/gamedata/models"
	pkgerrors "mcgame-server/pkg/errors"
)

const (
	dailyFights      = 20
	mostDailyFights  = 30
	extraFightPrice  = 5
	fightWait        = 10 * time.Minute
	waitPerGold      = 30 * time.Second
	entryTeam        = "conf1"
	entryDay         = "day"
	keepTeamName     = "nl"
	arenaDayTemplate = "2006-01-02"
)

var (
	ErrNotEntered   = errors.New("not entered in the pet arena")
	ErrNoFightsLeft = errors.New("no pet arena fights left today")
	ErrMustWait     = errors.New("pet arena wait not over")
	ErrMostFights   = errors.New("no more pet arena fights can be bought today")
	ErrArenaGold    = errors.New("not enough gold for the pet arena")
	ErrNoOpponent   = errors.New("pet arena opponent cannot be fought")
)

type goldRepository interface {
	Update(ctx context.Context, char *domainchar.Character) error
}

func (s *Service) entryToday(ctx context.Context, charID int64) (*petarena.Entry, error) {
	entry, err := s.arenaRepo.GetEntry(ctx, charID, s.config.Season)
	if errors.Is(err, pkgerrors.ErrNotFound) || (err == nil && entry == nil) {
		return nil, ErrNotEntered
	}
	if err != nil {
		return nil, err
	}
	s.startDay(entry)
	return entry, nil
}

func (s *Service) startDay(entry *petarena.Entry) {
	today := s.now().In(models.GameTimezone).Format(arenaDayTemplate)
	if entry.ConfData == nil {
		entry.ConfData = map[string]interface{}{}
	}
	if entry.ConfData[entryDay] == today {
		return
	}
	entry.ConfData[entryDay] = today
	entry.UsedFights, entry.MaxFights, entry.CooldownEndsAtMS = 0, dailyFights, 0
}

func (s *Service) waitLeft(entry *petarena.Entry) time.Duration {
	return min(time.UnixMilli(entry.CooldownEndsAtMS).Sub(s.now()), fightWait)
}

func (s *Service) mayFight(entry *petarena.Entry) error {
	switch {
	case entry.UsedFights >= entry.MaxFights:
		return ErrNoFightsLeft
	case s.waitLeft(entry) > 0:
		return ErrMustWait
	}
	return nil
}

func (s *Service) pay(ctx context.Context, charID int64, price int64) (int64, error) {
	wallet, ok := s.charRepo.(goldRepository)
	if !ok {
		return 0, errors.New("pet arena: gold cannot be charged")
	}
	char, err := s.charRepo.FindByID(ctx, charID)
	if err != nil {
		return 0, fmt.Errorf("pet arena: read gold: %w", err)
	}
	if char == nil || char.Gold < price {
		return 0, ErrArenaGold
	}
	char.Gold -= price
	if err := wallet.Update(ctx, char); err != nil {
		return 0, fmt.Errorf("pet arena: charge gold: %w", err)
	}
	return char.Gold, nil
}

func (s *Service) BuyFight(ctx context.Context, charID int64) (most int, gold int64, err error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	entry, err := s.entryToday(ctx, charID)
	if err != nil {
		return 0, 0, err
	}
	if entry.MaxFights >= mostDailyFights {
		return entry.MaxFights, 0, ErrMostFights
	}
	price := int64(entry.MaxFights-dailyFights+1) * extraFightPrice
	if gold, err = s.pay(ctx, charID, price); err != nil {
		return entry.MaxFights, 0, err
	}
	entry.MaxFights++
	return entry.MaxFights, gold, s.arenaRepo.SaveEntry(ctx, entry)
}

func (s *Service) EndWait(ctx context.Context, charID int64) (gold int64, paid bool, err error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	entry, err := s.entryToday(ctx, charID)
	if err != nil {
		return 0, false, err
	}
	left := s.waitLeft(entry)
	if left <= 0 {
		return 0, false, nil
	}
	price := int64((left + waitPerGold - 1) / waitPerGold)
	if gold, err = s.pay(ctx, charID, price); err != nil {
		return 0, false, err
	}
	entry.CooldownEndsAtMS = 0
	return gold, true, s.arenaRepo.SaveEntry(ctx, entry)
}

func (s *Service) FightState(ctx context.Context, charID int64) (used int, waitEndsMS int64, combo int, err error) {
	entry, err := s.entryToday(ctx, charID)
	if err != nil {
		return 0, 0, 0, err
	}
	ranking, err := s.arenaRepo.GetOrCreateRanking(ctx, charID, s.config.Season)
	if err != nil {
		return 0, 0, 0, err
	}
	return entry.UsedFights, entry.CooldownEndsAtMS, ranking.MaxWinStreak, nil
}

func (s *Service) Name(ctx context.Context, charID int64) string {
	if s.charRepo != nil {
		if char, err := s.charRepo.FindByID(ctx, charID); err == nil && char != nil {
			return char.Name
		}
	}
	return fmt.Sprintf("%d", charID)
}
