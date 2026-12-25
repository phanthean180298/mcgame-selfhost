// Locking an offer: what may be offered, and how it is remembered. An offer is locked once and cannot be exchanged for another.
package trade

import (
	"context"
	"sort"

	domainchar "mcgame-server/internal/domain/character"
	domainitem "mcgame-server/internal/domain/item"
	pkgerrors "mcgame-server/pkg/errors"

	"go.uber.org/zap"
)

func (s *Service) LockTrade(ctx context.Context, charID int64, input *LockInput) (*LockResult, error) {
	if input == nil {
		return nil, pkgerrors.ErrInvalidInput
	}

	s.mu.Lock()
	session, err := s.getSessionByCharacterLocked(charID)
	if err != nil {
		s.mu.Unlock()
		return nil, errNoTrade
	}
	isExecuting, isLocked := session.Executing, session.Offers[charID] != nil && session.Offers[charID].Locked
	s.mu.Unlock()
	if isExecuting {
		return nil, errExecuting
	}
	if isLocked {
		return nil, errAlreadyLocked
	}

	offer, err := s.buildOffer(ctx, charID, input)
	if err != nil {
		return nil, err
	}

	s.mu.Lock()
	defer s.mu.Unlock()

	session, err = s.getSessionByCharacterLocked(charID)
	if err != nil {
		return nil, errNoTrade
	}
	targetID := session.otherParty(charID)
	targetOffer := session.Offers[targetID]
	if targetOffer == nil {
		return nil, errNoTrade
	}
	if session.Executing {
		return nil, errExecuting
	}
	if own := session.Offers[charID]; own != nil && own.Locked {
		return nil, errAlreadyLocked
	}

	offer.Locked = true
	offer.Confirmed = false
	session.Offers[charID] = offer

	s.logger.Info("Trade side locked",
		zap.Int64("trade_id", session.ID),
		zap.Int64("locker_id", charID),
		zap.Int64("target_id", targetID),
		zap.Int64("money", offer.Money),
		zap.Int64("gold", offer.Gold),
		zap.Int("item_count", len(offer.Items)))

	return &LockResult{
		TradeID:       session.ID,
		LockerID:      charID,
		TargetID:      targetID,
		OfferCallback: buildOfferCallback(offer),
		HiddenItems:   offerItemSlots(offer.Items),
	}, nil
}

func (s *Service) buildOffer(ctx context.Context, charID int64, input *LockInput) (*tradeOffer, error) {
	if input.Money < 0 || input.Gold < 0 {
		return nil, errAmount
	}

	char, err := s.charRepo.FindByID(ctx, charID)
	if err != nil {
		return nil, err
	}
	if char.Money < input.Money {
		return nil, errMoney
	}
	if char.Gold < input.Gold {
		return nil, errGold
	}

	petIDs := normalizePetIDs(input.PetIDs)
	pets, err := s.lockPets(ctx, char, petIDs)
	if err != nil {
		return nil, err
	}

	items, err := s.validateLockItems(ctx, charID, input.ItemIDs)
	if err != nil {
		return nil, err
	}

	offer := &tradeOffer{
		Money:     input.Money,
		Gold:      input.Gold,
		PetIDs:    petIDs,
		Pets:      pets,
		Items:     items,
		Locked:    false,
		Confirmed: false,
	}
	return offer, nil
}

func (s *Service) validateLockItems(ctx context.Context, charID int64, itemIDs map[int]int64) (map[int]*offeredItem, error) {
	if len(itemIDs) > maxTradeItems {
		return nil, errTooMany
	}

	seen := make(map[int64]struct{})
	items := make(map[int]*offeredItem, len(itemIDs))
	slotKeys := make([]int, 0, len(itemIDs))
	for slot := range itemIDs {
		slotKeys = append(slotKeys, slot)
	}
	sort.Ints(slotKeys)

	for _, slot := range slotKeys {
		itemID := itemIDs[slot]
		if slot < 1 || slot > maxTradeItems {
			return nil, errTooMany
		}
		if itemID <= 0 {
			return nil, errItemGone
		}
		if _, exists := seen[itemID]; exists {
			return nil, errDuplicate
		}
		seen[itemID] = struct{}{}

		it, err := s.itemRepo.FindByID(ctx, itemID)
		if err != nil {
			return nil, errItemGone
		}
		if it.CharacterID != charID {
			return nil, errItemGone
		}
		if it.SlotType != domainitem.SlotTypeBag {
			return nil, errItemGone
		}
		if it.IsBound {
			return nil, errItemBound
		}

		items[slot] = &offeredItem{
			Slot:     slot,
			ItemID:   itemID,
			SID:      it.CalculateSID(),
			Mark:     ItemMark(it),
			Snapshot: it.ToDTO(),
		}
	}

	return items, nil
}

func (s *Service) lockPets(ctx context.Context, char *domainchar.Character, petIDs []int64) (map[int64]*offeredPet, error) {
	pets := make(map[int64]*offeredPet)
	for _, petID := range petIDs {
		if petID <= 0 {
			continue
		}
		if _, exists := pets[petID]; exists {
			return nil, errDuplicate
		}
		p, err := s.petRepo.FindByID(ctx, petID)
		if err != nil || p == nil || p.CharacterID != char.ID {
			return nil, errPetGone
		}
		if err := PetRefusal(p, char); err != nil {
			return nil, err
		}
		pets[petID] = &offeredPet{Mark: PetMark(p), Snapshot: p.ToDTO()}
	}
	return pets, nil
}
