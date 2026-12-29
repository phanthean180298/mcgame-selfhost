// Mail service. What a mail carries is claimed once. Mails between players with things are in parcel.go.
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
	spender  Spender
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
	recipient, subject, text, err := cleanMail(recipient, subject, text, false)
	if err != nil {
		return nil, err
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
	deleted, returned, err := s.store.Delete(ctx, mailIDs, characterID)
	for _, delivery := range returned {
		s.Announce(ctx, delivery)
	}
	return deleted, err
}

func (s *Service) Claim(ctx context.Context, characterID, mailID int64, mayPay bool) (*Mail, *grant.Outcome, error) {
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
	if mail.AsksPayment() && !mayPay {
		return mail, nil, ErrPayment
	}

	var items []*item.Item
	if mail.Kept.Item != nil {
		items = []*item.Item{mail.Kept.Item}
	} else if mail.TemplateID > 0 {
		items, err = s.items.BuildGrantItems(mail.TemplateID, mail.ItemType, mail.StackCount, mail.IsBound)
		if err != nil {
			return nil, nil, err
		}
	}
	var payment *Delivery
	outcome, err := s.granter.Grant(ctx,
		grant.Assets{
			CharacterID: characterID, Money: mail.Money, Gold: mail.Gold, Items: items, Pet: mail.Kept.Pet,
			CostMoney: mail.CodMoney, CostGold: mail.CodGold,
		},
		func(ctx context.Context, placed []*item.Item) error {
			var err error
			payment, err = s.store.Claim(ctx, mail, placed)
			return err
		})
	if err != nil {
		return mail, nil, err
	}
	if payment != nil {
		s.Announce(ctx, *payment)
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

func cleanMail(recipient, subject, text string, mayBeEmpty bool) (string, string, string, error) {
	recipient = strings.TrimSpace(recipient)
	subject, text, err := cleanText(subject, text, mayBeEmpty)
	if err != nil {
		return "", "", "", err
	}
	if recipient == "" || !utf8.ValidString(recipient) || strings.ContainsRune(recipient, 0) {
		return "", "", "", ErrNoRecipient
	}
	return recipient, subject, text, nil
}

func cleanText(subject, text string, mayBeEmpty bool) (string, string, error) {
	subject = strings.TrimSpace(strings.Map(dropControl(false), subject))
	text = strings.TrimSpace(strings.Map(dropControl(true), strings.ReplaceAll(text, "\r", "\n")))
	if subject == "" && text == "" && !mayBeEmpty {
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
	var refusal grant.Refusal
	if errors.As(err, &refusal) {
		return true
	}
	for _, known := range []error{
		ErrNoRecipient, ErrMailboxFull, ErrSelf, ErrBlocked, ErrDailyLimit, ErrInvalidText, ErrGone, ErrClaimed, ErrInvalidGift, ErrNothingSent, ErrPayment,
		grant.ErrBagFull, grant.ErrPetsFull, grant.ErrOffline, grant.ErrTooPoor, grant.ErrItemBound, grant.ErrItemChanged,
	} {
		if errors.Is(err, known) {
			return true
		}
	}
	return false
}
