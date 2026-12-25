// Every five minutes: looks at the pace of everybody online, at addresses with many accounts, and
// sends the warning mails that are switched on. Alerts are only for the operators; nobody is locked
// here. The database decides who gets a mail (once a day for each kind) and the reference of the mail
// makes a repeat harmless, so a restart between the two steps neither loses nor doubles one.
package watch

import (
	"context"
	"encoding/json"
	"fmt"
	"time"

	"go.uber.org/zap"

	"mcgame-server/internal/application/mail"
	"mcgame-server/internal/domain/watch"
)

const (
	KindBot      = "bot"
	roundTimeout = time.Minute
	mailAuthor   = "alert"
)

type Settings struct {
	AddressAccounts int
	LongHours       int
	Score           int
}

type Letter struct {
	ID          int64
	CharacterID int64
	Subject     string
	Text        string
}

type Store interface {
	PassedAddresses(ctx context.Context) (map[string]bool, error)
	RaiseAlert(ctx context.Context, kind, accountID string, score int, evidence []byte) error
	CheckAddresses(ctx context.Context, accounts int) (int, error)
	ClaimLetters(ctx context.Context) ([]Letter, error)
	LetterSent(ctx context.Context, id int64) error
}

type Players interface {
	TakeRhythms() []watch.Player
}

type Mailer interface {
	SendCampaign(ctx context.Context, campaign mail.Campaign, toEveryone bool) (int64, bool, error)
}

type Service struct {
	store    Store
	players  Players
	mailer   Mailer
	settings func() Settings
	judge    *watch.Judge
	now      func() time.Time
	logger   *zap.Logger
}

func NewService(store Store, players Players, mailer Mailer, settings func() Settings, logger *zap.Logger) *Service {
	return &Service{store: store, players: players, mailer: mailer, settings: settings, judge: watch.NewJudge(), now: time.Now, logger: logger}
}

func (s *Service) Run(ctx context.Context) {
	ticker := time.NewTicker(watch.Round)
	defer ticker.Stop()
	for {
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
			s.Round(ctx)
		}
	}
}

func (s *Service) Round(ctx context.Context) {
	ctx, cancel := context.WithTimeout(ctx, roundTimeout)
	defer cancel()
	settings := s.settings()
	for _, step := range []struct {
		name string
		run  func() error
	}{
		{"pace of the players", func() error { return s.judgePlayers(ctx, settings) }},
		{"accounts of one address", func() error { return s.checkAddresses(ctx, settings.AddressAccounts) }},
		{"warning mails", func() error { return s.sendLetters(ctx) }},
	} {
		if err := step.run(); err != nil && ctx.Err() == nil {
			s.logger.Error("Watch step failed, tried again in the next round", zap.String("step", step.name), zap.Error(err))
		}
	}
}

func (s *Service) judgePlayers(ctx context.Context, settings Settings) error {
	players := s.players.TakeRhythms()
	passed, err := s.store.PassedAddresses(ctx)
	if err != nil {
		return err
	}
	found := s.judge.Judge(s.now(), players, watch.Rules{LongHours: settings.LongHours, Score: settings.Score, Passed: passed})
	for _, one := range found {
		evidence, err := json.Marshal(one.Evidence)
		if err != nil {
			return err
		}
		if err := s.store.RaiseAlert(ctx, KindBot, one.AccountID, one.Score, evidence); err != nil {
			return err
		}
	}
	return nil
}

func (s *Service) checkAddresses(ctx context.Context, accounts int) error {
	if accounts <= 0 {
		return nil
	}
	raised, err := s.store.CheckAddresses(ctx, accounts)
	if raised > 0 {
		s.logger.Info("Addresses with many accounts", zap.Int("new_alerts", raised))
	}
	return err
}

func (s *Service) sendLetters(ctx context.Context) error {
	letters, err := s.store.ClaimLetters(ctx)
	if err != nil {
		return err
	}
	for _, letter := range letters {
		_, _, err := s.mailer.SendCampaign(ctx, mail.Campaign{
			Reference: fmt.Sprintf("alert-mail:%d", letter.ID), Subject: letter.Subject, Text: letter.Text,
			RecipientIDs: []int64{letter.CharacterID}, CreatedBy: mailAuthor,
		}, false)
		if err != nil {
			return fmt.Errorf("warning mail %d: %w", letter.ID, err)
		}
		if err := s.store.LetterSent(ctx, letter.ID); err != nil {
			return err
		}
	}
	return nil
}
