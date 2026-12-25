// The four things a player does with donate and coin: look, exchange, buy, take a milestone gift.
// Exchange and Buy return no outcome and no error when the request was already carried out.
package donate

import (
	"context"
	"errors"
	"fmt"

	"mcgame-server/internal/application/mail"
	"mcgame-server/internal/domain/grant"
	"mcgame-server/internal/domain/item"
)

type Service struct {
	store   Store
	granter Granter
	items   ItemBuilder
	mailer  Mailer
}

func NewService(store Store, granter Granter, items ItemBuilder, mailer Mailer) *Service {
	return &Service{store: store, granter: granter, items: items, mailer: mailer}
}

func (s *Service) State(ctx context.Context, characterID int64) (*State, error) {
	state, err := s.store.State(ctx, characterID)
	if err != nil {
		return nil, err
	}
	if !state.Enabled {
		return &State{}, nil
	}
	return state, nil
}

func (s *Service) History(ctx context.Context, characterID int64) ([]Entry, error) {
	return s.store.History(ctx, characterID, HistoryLimit)
}

func (s *Service) Exchange(ctx context.Context, characterID, coin int64, request string) (*grant.Outcome, int64, error) {
	if coin <= 0 || coin > MaxExchange || !validRequest(request) {
		return nil, 0, ErrInvalid
	}
	state, err := s.store.State(ctx, characterID)
	if err != nil {
		return nil, 0, err
	}
	if !state.Enabled {
		return nil, 0, ErrOff
	}
	gold := coin * state.GoldPerCoin
	outcome, err := s.granter.Grant(ctx, grant.Assets{CharacterID: characterID, Gold: gold},
		func(ctx context.Context, _ []*item.Item) error {
			return s.store.Exchange(ctx, characterID, coin, gold, request)
		})
	if errors.Is(err, ErrRepeated) {
		return nil, 0, nil
	}
	return outcome, gold, err
}

func (s *Service) Buy(ctx context.Context, purchase Purchase) (*grant.Outcome, error) {
	if purchase.Quantity <= 0 || purchase.Quantity > MaxQuantity || purchase.Price <= 0 || !validRequest(purchase.Request) {
		return nil, ErrInvalid
	}
	state, err := s.State(ctx, purchase.CharacterID)
	if err != nil {
		return nil, err
	}
	if !state.Enabled {
		return nil, ErrOff
	}
	good := findGood(state.Goods, purchase.GoodID)
	if good == nil {
		return nil, ErrClosed
	}
	items, err := s.items.BuildGrantItems(good.TemplateID, good.ItemType, good.Count*purchase.Quantity, good.Bound)
	if err != nil {
		return nil, fmt.Errorf("donate good %d: %w: %w", good.ID, ErrBadGift, err)
	}
	outcome, err := s.granter.Grant(ctx, grant.Assets{CharacterID: purchase.CharacterID, Items: items},
		func(ctx context.Context, placed []*item.Item) error {
			return s.store.Buy(ctx, purchase, placed)
		})
	if errors.Is(err, ErrRepeated) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	s.items.OnItemsGranted(ctx, purchase.CharacterID, outcome.Items)
	return outcome, nil
}

func (s *Service) ClaimMilestone(ctx context.Context, characterID, milestoneID int64) error {
	state, err := s.State(ctx, characterID)
	if err != nil {
		return err
	}
	if !state.Enabled {
		return ErrOff
	}
	milestone := findMilestone(state.Milestones, milestoneID)
	if milestone == nil {
		return ErrClosed
	}
	for _, gift := range milestone.Items {
		stacks, err := s.items.BuildGrantItems(gift.ID, gift.Type, gift.Count, gift.Bound)
		if err != nil {
			return fmt.Errorf("milestone %d: %w: %w", milestoneID, ErrBadGift, err)
		}
		if len(stacks) > maxGiftStacks {
			return fmt.Errorf("milestone %d: %w: item %d fills %d places", milestoneID, ErrBadGift, gift.ID, len(stacks))
		}
	}
	mailIDs, err := s.store.ClaimMilestone(ctx, characterID, milestoneID)
	if err != nil {
		return err
	}
	for _, id := range mailIDs {
		s.mailer.Announce(ctx, mail.Delivery{MailID: id, RecipientID: characterID})
	}
	return nil
}

func validRequest(request string) bool {
	return len(request) >= minRequest && len(request) <= maxRequest
}

func findGood(goods []Good, id int64) *Good {
	for i := range goods {
		if goods[i].ID == id {
			return &goods[i]
		}
	}
	return nil
}

func findMilestone(milestones []Milestone, id int64) *Milestone {
	for i := range milestones {
		if milestones[i].ID == id {
			return &milestones[i]
		}
	}
	return nil
}
