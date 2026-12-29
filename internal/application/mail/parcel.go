// Mails between players that carry silver, gold, one thing or one pet, and may ask for a payment.
// What is sent leaves the sender in the same transaction that writes the mail. A mail that is thrown
// away or runs out gives everything back to the sender in a new mail; a payment reaches the sender
// the same way.
package mail

import (
	"context"

	"mcgame-server/internal/domain/grant"
	"mcgame-server/internal/domain/item"
	"mcgame-server/internal/domain/pet"

	"go.uber.org/zap"
)

const (
	MaxParcelMoney = 2_000_000_000
	expiredBatch   = 100
)

type Parcel struct {
	Money    int64
	Gold     int64
	CodMoney int64
	CodGold  int64
	ItemID   int64
	PetID    int64
}

func (p Parcel) IsEmpty() bool {
	return p.Money == 0 && p.Gold == 0 && p.ItemID == 0 && p.PetID == 0
}

func (p Parcel) isValid() bool {
	for _, amount := range []int64{p.Money, p.Gold, p.CodMoney, p.CodGold} {
		if amount < 0 || amount > MaxParcelMoney {
			return false
		}
	}
	return p.ItemID >= 0 && p.PetID >= 0 && (p.ItemID == 0 || p.PetID == 0)
}

type Kept struct {
	Item *item.Item
	Pet  *pet.Pet
}

type Spender interface {
	Spend(ctx context.Context, spend grant.Spend, store grant.SpendStore) (*grant.Taken, error)
}

func (s *Service) SetSpender(spender Spender) {
	s.spender = spender
}

func (s *Service) SendParcel(ctx context.Context, senderID int64, recipient, subject, text string, parcel Parcel) (*Sent, *grant.Taken, error) {
	if !parcel.isValid() {
		return nil, nil, ErrInvalidGift
	}
	if parcel.IsEmpty() {
		return nil, nil, ErrNothingSent
	}
	recipient, subject, text, err := cleanMail(recipient, subject, text, true)
	if err != nil {
		return nil, nil, err
	}
	var sent *Sent
	taken, err := s.spender.Spend(ctx,
		grant.Spend{CharacterID: senderID, Money: parcel.Money, Gold: parcel.Gold, ItemID: parcel.ItemID, PetID: parcel.PetID},
		func(ctx context.Context, taken grant.Taken) error {
			var err error
			sent, err = s.store.SendParcel(ctx, senderID, recipient, subject, text, parcel, taken)
			return err
		})
	if err != nil {
		return nil, nil, err
	}
	s.logger.Info("Mail with things sent", zap.Int64("mail_id", sent.MailID), zap.Int64("sender_id", senderID),
		zap.Int64("recipient_id", sent.RecipientID), zap.Int64("money", parcel.Money), zap.Int64("gold", parcel.Gold),
		zap.Int64("item_id", parcel.ItemID), zap.Int64("pet_id", parcel.PetID),
		zap.Int64("cod_money", parcel.CodMoney), zap.Int64("cod_gold", parcel.CodGold))
	s.Announce(ctx, Delivery{MailID: sent.MailID, RecipientID: sent.RecipientID})
	return sent, taken, nil
}

func (s *Service) returnExpired(ctx context.Context) error {
	for {
		returned, err := s.store.ReturnExpired(ctx, expiredBatch)
		if err != nil {
			return err
		}
		for _, delivery := range returned {
			s.Announce(ctx, delivery)
		}
		if len(returned) < expiredBatch {
			return nil
		}
	}
}
