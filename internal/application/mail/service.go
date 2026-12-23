// Mail service. Players send text only; money and items come from system mail and are claimed once.
package mail

import (
	"context"
	"errors"
	"strings"
	"time"
	"unicode"
	"unicode/utf8"

	"mcgame-server/internal/domain/grant"
	"mcgame-server/internal/domain/item"

	"go.uber.org/zap"
)

type Service struct {
	store    Store
	granter  Granter
	items    ItemBuilder
	notifier Notifier
	wake     chan struct{}
	logger   *zap.Logger
}

func NewService(store Store, granter Granter, items ItemBuilder, logger *zap.Logger) *Service {
	return &Service{store: store, granter: granter, items: items, wake: make(chan struct{}, 1), logger: logger}
}

func (s *Service) SetNotifier(notifier Notifier) {
	s.notifier = notifier
}

func (s *Service) List(ctx context.Context, characterID int64) ([]*Mail, error) {
	return s.store.List(ctx, characterID, 0, MaxListed)
}

func (s *Service) Send(ctx context.Context, senderID int64, recipient, subject, text string) (*Sent, error) {
	recipient = strings.TrimSpace(recipient)
	subject, text, err := cleanText(subject, text)
	if err != nil {
		return nil, err
	}
	if recipient == "" || !utf8.ValidString(recipient) || strings.ContainsRune(recipient, 0) {
		return nil, ErrNoRecipient
	}
	sent, err := s.store.SendPlayer(ctx, senderID, recipient, subject, text)
	if err != nil {
		return nil, err
	}
	s.Announce(ctx, Delivery{MailID: sent.MailID, RecipientID: sent.RecipientID})
	return sent, nil
}

func (s *Service) MarkRead(ctx context.Context, characterID, mailID int64) (time.Time, error) {
	return s.store.MarkRead(ctx, mailID, characterID)
}

func (s *Service) Delete(ctx context.Context, characterID int64, mailIDs []int64) ([]int64, error) {
	if len(mailIDs) == 0 || len(mailIDs) > MaxListed {
		return nil, ErrGone
	}
	return s.store.Delete(ctx, mailIDs, characterID)
}

func (s *Service) Claim(ctx context.Context, characterID, mailID int64) (*Mail, *grant.Outcome, error) {
	found, err := s.store.List(ctx, characterID, mailID, 1)
	if err != nil {
		return nil, nil, err
	}
	if len(found) == 0 {
		return nil, nil, ErrGone
	}
	mail := found[0]
	if !mail.HasGift() {
		return mail, nil, ErrClaimed
	}

	var items []*item.Item
	if mail.TemplateID > 0 {
		items, err = s.items.BuildGrantItems(mail.TemplateID, mail.ItemType, mail.StackCount, mail.IsBound)
		if err != nil {
			return nil, nil, err
		}
	}
	outcome, err := s.granter.Grant(ctx,
		grant.Assets{CharacterID: characterID, Money: mail.Money, Gold: mail.Gold, Items: items},
		func(ctx context.Context, placed []*item.Item) error {
			return s.store.Claim(ctx, mailID, characterID, placed)
		})
	if err != nil {
		return mail, nil, err
	}
	s.items.OnItemsGranted(ctx, characterID, outcome.Items)
	return mail, outcome, nil
}

func (s *Service) Announce(ctx context.Context, delivery Delivery) {
	if s.notifier == nil || !s.notifier.IsOnline(delivery.RecipientID) {
		return
	}
	found, err := s.store.List(ctx, delivery.RecipientID, delivery.MailID, 1)
	if err != nil || len(found) == 0 {
		s.logger.Warn("Player not told about a new mail", zap.Int64("mail_id", delivery.MailID), zap.Error(err))
		return
	}
	s.notifier.NotifyMail(found[0])
}

func cleanText(subject, text string) (string, string, error) {
	subject = strings.TrimSpace(strings.Map(dropControl(false), subject))
	text = strings.TrimSpace(strings.Map(dropControl(true), strings.ReplaceAll(text, "\r", "\n")))
	if subject == "" && text == "" {
		return "", "", ErrInvalidText
	}
	if utf8.RuneCountInString(subject) > MaxSubjectRunes || utf8.RuneCountInString(text) > MaxTextRunes {
		return "", "", ErrInvalidText
	}
	return subject, text, nil
}

func dropControl(keepLines bool) func(rune) rune {
	return func(r rune) rune {
		if (keepLines && r == '\n') || (!unicode.IsControl(r) && r != utf8.RuneError) {
			return r
		}
		return -1
	}
}

func IsRefusal(err error) bool {
	for _, known := range []error{
		ErrNoRecipient, ErrMailboxFull, ErrSelf, ErrBlocked, ErrDailyLimit, ErrInvalidText, ErrGone, ErrClaimed,
		grant.ErrBagFull, grant.ErrOffline,
	} {
		if errors.Is(err, known) {
			return true
		}
	}
	return false
}
