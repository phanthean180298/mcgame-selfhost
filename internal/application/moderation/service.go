// Chat moderation: timed mutes per account, the banned word list and reserved character names.
package moderation

import (
	"context"
	"errors"
	"strings"
	"time"
)

const (
	maxVisibleRunes = 200
	maxRawBytes     = 4_000
)

var (
	ErrTooLong      = errors.New("the message is too long")
	ErrNameRefused  = errors.New("the name is not allowed")
	reservedPhrases = []string{"gm", "admin", "quản trị", "quản trị viên", "hệ thống", "system"}
)

type MutedError struct {
	Until  time.Time
	Reason string
}

func (e *MutedError) Error() string { return "muted until " + e.Until.Format(time.RFC3339) }

type Mute struct {
	Until  time.Time
	Reason string
}

type Store interface {
	ActiveMute(ctx context.Context, accountID string) (*Mute, error)
	SetMute(ctx context.Context, accountID string, until time.Time, reason, actor string) error
	DeleteMute(ctx context.Context, accountID string) error
}

type Service struct {
	store Store
	words func() []string
}

func NewService(store Store, words func() []string) *Service {
	return &Service{store: store, words: words}
}

func (s *Service) CheckMute(ctx context.Context, accountID string) error {
	mute, err := s.store.ActiveMute(ctx, accountID)
	if err != nil {
		return err
	}
	if mute != nil {
		return &MutedError{Until: mute.Until, Reason: mute.Reason}
	}
	return nil
}

func (s *Service) CleanMessage(ctx context.Context, accountID, raw string) (string, error) {
	if len(raw) > maxRawBytes || VisibleLength(raw) > maxVisibleRunes {
		return "", ErrTooLong
	}
	if err := s.CheckMute(ctx, accountID); err != nil {
		return "", err
	}
	return strings.TrimSpace(CleanMarkup(raw, s.words())), nil
}

func (s *Service) MaskText(text string) string {
	return MaskWords(text, s.words())
}

func (s *Service) CheckName(name string) error {
	if HasBannedWord(name, s.words()) || HasBannedWord(name, reservedPhrases) || strings.ContainsAny(name, "<>|&\"'[]@") {
		return ErrNameRefused
	}
	return nil
}

func (s *Service) ActiveMute(ctx context.Context, accountID string) (*Mute, error) {
	return s.store.ActiveMute(ctx, accountID)
}

func (s *Service) Mute(ctx context.Context, accountID string, length time.Duration, reason, actor string) error {
	return s.store.SetMute(ctx, accountID, time.Now().Add(length), reason, actor)
}

func (s *Service) Unmute(ctx context.Context, accountID string) error {
	return s.store.DeleteMute(ctx, accountID)
}
