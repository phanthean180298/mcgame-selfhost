// Sends the announcements written on the dashboard. Every few seconds the database hands over what is due
// and marks it as taken in the same step, so a restart or a second server never sends one twice. One that
// was due more than ten minutes ago, because the server was down, is not sent any more. If the server stops
// between taking and sending, the dashboard shows that nobody knows whether it arrived.
// Texts for the moment of login are kept in memory and read when a character enters.
package announce

import (
	"context"
	"sync/atomic"
	"time"

	"go.uber.org/zap"
)

const (
	KindMiddle = "middle"
	KindChat   = "chat"
	KindLogin  = "login"

	interval     = 5 * time.Second
	roundTimeout = 10 * time.Second
)

var callbacks = map[string]string{KindMiddle: "onSystemMidMsg", KindChat: "onSystemSay"}

type Message struct {
	SendID int64
	Kind   string
	Body   string
}

type Store interface {
	Claim(ctx context.Context) ([]Message, error)
	Sent(ctx context.Context, sendID int64, reached int) error
}

type Players interface {
	BroadcastToAll(method string, data interface{})
	PlayingCount() int
}

type Service struct {
	store   Store
	players Players
	login   atomic.Pointer[[]string]
	logger  *zap.Logger
}

func NewService(store Store, players Players, logger *zap.Logger) *Service {
	return &Service{store: store, players: players, logger: logger}
}

func (s *Service) LoginTexts() []string {
	if texts := s.login.Load(); texts != nil {
		return *texts
	}
	return nil
}

func (s *Service) Run(ctx context.Context) {
	ticker := time.NewTicker(interval)
	defer ticker.Stop()
	for {
		if err := s.Round(ctx); err != nil && ctx.Err() == nil {
			s.logger.Error("Announcements not sent, tried again in a moment", zap.Error(err))
		}
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
		}
	}
}

func (s *Service) Round(ctx context.Context) error {
	ctx, cancel := context.WithTimeout(ctx, roundTimeout)
	defer cancel()
	messages, err := s.store.Claim(ctx)
	if err != nil {
		return err
	}
	var login []string
	var failed error
	for _, message := range messages {
		if message.Kind == KindLogin {
			login = append(login, message.Body)
			continue
		}
		s.players.BroadcastToAll(callbacks[message.Kind], message.Body)
		if err := s.store.Sent(ctx, message.SendID, s.players.PlayingCount()); err != nil {
			failed = err
		}
	}
	s.login.Store(&login)
	return failed
}
