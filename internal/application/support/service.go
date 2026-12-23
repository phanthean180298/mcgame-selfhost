// Support requests and player reports. A player writes "/gm text" or "/baocao name reason" in the
// chat box, or sends a mail to "GM". Staff answer in the dashboard and the player gets a mail.
package support

import (
	"context"
	"errors"
	"strings"
	"unicode/utf8"

	"mcgame-server/internal/application/mail"
	"mcgame-server/internal/application/moderation"
)

const (
	KindQuestion  = "question"
	KindReport    = "report"
	MaxOpen       = 3
	MaxDaily      = 10
	maxRunes      = 1_000
	maxNameWords  = 6
	questionStart = "/gm"
	reportStart   = "/baocao"
	mailboxName   = "gm"
)

var (
	ErrEmpty    = errors.New("the request has no text")
	ErrTooMany  = errors.New("too many open requests")
	ErrNoTarget = errors.New("the reported player does not exist")
	ErrGone     = errors.New("the request does not exist")
	ErrAnswered = errors.New("the request was already answered")
)

type Store interface {
	Create(ctx context.Context, characterID int64, kind, message, reportedName string) error
	Answer(ctx context.Context, requestID int64, answer, actor string) (mail.Delivery, error)
}

type Mailer interface {
	Announce(ctx context.Context, delivery mail.Delivery)
}

type Service struct {
	store  Store
	mailer Mailer
}

func NewService(store Store, mailer Mailer) *Service {
	return &Service{store: store, mailer: mailer}
}

func IsMailbox(recipient string) bool {
	return strings.EqualFold(strings.TrimSpace(recipient), mailboxName)
}

func (s *Service) FromChat(ctx context.Context, characterID int64, raw string) (handled bool, err error) {
	command, text, _ := strings.Cut(moderation.PlainText(raw), " ")
	switch strings.ToLower(command) {
	case questionStart:
		return true, s.Ask(ctx, characterID, text)
	case reportStart:
		return true, s.report(ctx, characterID, text)
	default:
		return false, nil
	}
}

func (s *Service) Ask(ctx context.Context, characterID int64, text string) error {
	text, err := checkText(text)
	if err != nil {
		return err
	}
	return s.store.Create(ctx, characterID, KindQuestion, text, "")
}

func (s *Service) report(ctx context.Context, characterID int64, text string) error {
	words := strings.Fields(text)
	if len(words) < 2 {
		return ErrEmpty
	}
	for count := min(len(words)-1, maxNameWords); count > 0; count-- {
		reason, err := checkText(strings.Join(words[count:], " "))
		if err != nil {
			return err
		}
		err = s.store.Create(ctx, characterID, KindReport, reason, strings.Join(words[:count], " "))
		if !errors.Is(err, ErrNoTarget) {
			return err
		}
	}
	return ErrNoTarget
}

func (s *Service) Answer(ctx context.Context, requestID int64, answer, actor string) error {
	answer = strings.TrimSpace(answer)
	if answer == "" || utf8.RuneCountInString(answer) > mail.MaxTextRunes {
		return ErrEmpty
	}
	delivery, err := s.store.Answer(ctx, requestID, answer, actor)
	if err != nil {
		return err
	}
	if delivery.MailID > 0 {
		s.mailer.Announce(ctx, delivery)
	}
	return nil
}

func checkText(text string) (string, error) {
	text = strings.TrimSpace(text)
	if text == "" || utf8.RuneCountInString(text) > maxRunes {
		return "", ErrEmpty
	}
	return text, nil
}
