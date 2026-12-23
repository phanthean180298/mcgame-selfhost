// Gift codes typed in the award panel. The rewards arrive as system mail, written in the same
// transaction as the redemption. Wrong codes are counted per account, so codes cannot be guessed.
package giftcode

import (
	"context"
	"errors"
	"fmt"
	"strings"
	"time"

	"mcgame-server/internal/application/mail"
	"mcgame-server/internal/domain/item"

	"go.uber.org/zap"
)

const (
	maxCodeLength   = 64
	wrongCodeLimit  = 10
	wrongCodeWindow = time.Hour
)

var (
	ErrUnknown      = errors.New("the code does not exist")
	ErrClosed       = errors.New("the code is not open")
	ErrAlreadyUsed  = errors.New("this account already used the code")
	ErrUsedUp       = errors.New("the code has no uses left")
	ErrTooManyTries = errors.New("too many wrong codes")
	ErrBadReward    = errors.New("the code has a reward the server cannot pay")
)

type Reward struct {
	Type   string
	Amount int64
	ItemID int
}

type Store interface {
	Rewards(ctx context.Context, code string) ([]Reward, error)
	Redeem(ctx context.Context, characterID int64, code string) (mailIDs []int64, err error)
}

type Counter interface {
	Count(ctx context.Context, key string) (int64, error)
	Increment(ctx context.Context, key string, ttl time.Duration) (int64, error)
}

type ItemBuilder interface {
	BuildGrantItems(templateID int, itemType item.ItemType, count int, isBound bool) ([]*item.Item, error)
}

type Mailer interface {
	Announce(ctx context.Context, delivery mail.Delivery)
}

type Service struct {
	store   Store
	counter Counter
	items   ItemBuilder
	mailer  Mailer
	logger  *zap.Logger
}

func NewService(store Store, counter Counter, items ItemBuilder, mailer Mailer, logger *zap.Logger) *Service {
	return &Service{store: store, counter: counter, items: items, mailer: mailer, logger: logger}
}

func (s *Service) Redeem(ctx context.Context, accountID string, characterID int64, rawCode string) error {
	code := strings.TrimSpace(rawCode)
	key := "giftcode:wrong:" + accountID
	wrong, err := s.counter.Count(ctx, key)
	if err != nil {
		return fmt.Errorf("read wrong code count: %w", err)
	}
	if wrong >= wrongCodeLimit {
		return ErrTooManyTries
	}
	if code == "" || len(code) > maxCodeLength {
		return s.countWrong(ctx, key)
	}

	rewards, err := s.store.Rewards(ctx, code)
	if err != nil {
		return err
	}
	if len(rewards) == 0 {
		return s.countWrong(ctx, key)
	}
	if err := s.checkRewards(rewards); err != nil {
		s.logger.Error("Gift code cannot be paid, fix its rewards in the dashboard", zap.Error(err))
		return ErrBadReward
	}
	mailIDs, err := s.store.Redeem(ctx, characterID, code)
	if errors.Is(err, ErrUnknown) {
		return s.countWrong(ctx, key)
	}
	if err != nil {
		return err
	}
	for _, id := range mailIDs {
		s.mailer.Announce(ctx, mail.Delivery{MailID: id, RecipientID: characterID})
	}
	return nil
}

func (s *Service) countWrong(ctx context.Context, key string) error {
	if _, err := s.counter.Increment(ctx, key, wrongCodeWindow); err != nil {
		return fmt.Errorf("count wrong code: %w", err)
	}
	return ErrUnknown
}

func (s *Service) checkRewards(rewards []Reward) error {
	var money, gold int64
	for _, reward := range rewards {
		if reward.Amount <= 0 || reward.Amount > mail.MaxCampaignMoney {
			return fmt.Errorf("%s amount %d", reward.Type, reward.Amount)
		}
		switch reward.Type {
		case "silver":
			money += reward.Amount
		case "gold":
			gold += reward.Amount
		case "item":
			if reward.Amount > mail.MaxCampaignItems {
				return fmt.Errorf("item count %d", reward.Amount)
			}
			if _, err := s.items.BuildGrantItems(reward.ItemID, item.ItemTypeConsumable, int(reward.Amount), true); err != nil {
				return err
			}
		default:
			return fmt.Errorf("reward type %q", reward.Type)
		}
	}
	if money > mail.MaxCampaignMoney || gold > mail.MaxCampaignGold {
		return fmt.Errorf("total of %d money and %d gold", money, gold)
	}
	return nil
}
