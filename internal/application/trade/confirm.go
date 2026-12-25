// Confirming a trade. The second confirmation carries it out, if every thing is still as it was when it was locked.
package trade

import (
	"context"

	domainchar "mcgame-server/internal/domain/character"
	domainitem "mcgame-server/internal/domain/item"

	"go.uber.org/zap"
)

func (s *Service) ConfirmTrade(ctx context.Context, charID int64) (*ConfirmResult, error) {
	s.mu.Lock()
	session, err := s.getSessionByCharacterLocked(charID)
	if err != nil {
		s.mu.Unlock()
		return nil, errNoTrade
	}

	targetID := session.otherParty(charID)
	selfOffer := session.Offers[charID]
	targetOffer := session.Offers[targetID]
	if selfOffer == nil || targetOffer == nil {
		s.mu.Unlock()
		return nil, errNoTrade
	}
	if !selfOffer.Locked || !targetOffer.Locked {
		s.mu.Unlock()
		return nil, errNotLocked
	}
	selfOffer.Confirmed = true
	if session.Executing {
		tradeID := session.ID
		s.mu.Unlock()
		return &ConfirmResult{
			TradeID:   tradeID,
			SelfID:    charID,
			TargetID:  targetID,
			Completed: false,
			Received:  []interface{}{},
		}, nil
	}
	if !targetOffer.Confirmed {
		tradeID := session.ID
		s.mu.Unlock()
		return &ConfirmResult{
			TradeID:   tradeID,
			SelfID:    charID,
			TargetID:  targetID,
			Completed: false,
			Received:  []interface{}{},
		}, nil
	}

	session.Executing = true
	snapshot := cloneSession(session)
	s.mu.Unlock()

	execution, execErr := s.executeTrade(ctx, snapshot)
	if execErr != nil {
		s.mu.Lock()
		s.detachSessionLocked(snapshot.ID)
		s.mu.Unlock()
		return &ConfirmResult{
			TradeID:             snapshot.ID,
			SelfID:              charID,
			TargetID:            targetID,
			Completed:           false,
			Failed:              true,
			Info:                execErr.Error(),
			Received:            []interface{}{},
			RestoredByCharacter: buildOfferRestores(snapshot),
		}, nil
	}

	s.mu.Lock()
	s.detachSessionLocked(snapshot.ID)
	s.mu.Unlock()

	s.logger.Info("Trade session completed",
		zap.Int64("trade_id", snapshot.ID),
		zap.Int64("initiator_id", snapshot.InitiatorID),
		zap.Int64("target_id", snapshot.TargetID))

	return &ConfirmResult{
		TradeID:   snapshot.ID,
		SelfID:    charID,
		TargetID:  targetID,
		Completed: true,
		Received:  toItemDTOList(execution.ReceivedByCharacter[charID]),
		AddedByCharacter: map[int64][]map[string]interface{}{
			snapshot.InitiatorID: toItemDTOMapList(execution.ReceivedByCharacter[snapshot.InitiatorID]),
			snapshot.TargetID:    toItemDTOMapList(execution.ReceivedByCharacter[snapshot.TargetID]),
		},
		CurrencyByCharacter: execution.CurrencyByCharacter,
		PetMoves:            execution.PetMoves,
	}, nil
}

func (s *Service) executeTrade(ctx context.Context, session *tradeSession) (*Outcome, error) {
	initOffer := session.Offers[session.InitiatorID]
	targetOffer := session.Offers[session.TargetID]
	if initOffer == nil || targetOffer == nil {
		return nil, errNoTrade
	}

	initChar, err := s.charRepo.FindByID(ctx, session.InitiatorID)
	if err != nil {
		return nil, err
	}
	targetChar, err := s.charRepo.FindByID(ctx, session.TargetID)
	if err != nil {
		return nil, err
	}

	if initChar.Money < initOffer.Money || initChar.Gold < initOffer.Gold {
		return nil, errCurrency
	}
	if targetChar.Money < targetOffer.Money || targetChar.Gold < targetOffer.Gold {
		return nil, errCurrency
	}

	if err := s.ensureBagCapacity(ctx, initChar, len(targetOffer.Items)); err != nil {
		return nil, err
	}
	if err := s.ensurePetCapacity(ctx, targetChar, len(initOffer.Pets), len(targetOffer.Pets)); err != nil {
		return nil, err
	}
	if err := s.ensurePetCapacity(ctx, initChar, len(targetOffer.Pets), len(initOffer.Pets)); err != nil {
		return nil, err
	}
	if err := s.ensureBagCapacity(ctx, targetChar, len(initOffer.Items)); err != nil {
		return nil, err
	}

	if err := s.validateTradeItems(ctx, session.InitiatorID, initOffer.Items); err != nil {
		return nil, err
	}
	if err := s.validateTradeItems(ctx, session.TargetID, targetOffer.Items); err != nil {
		return nil, err
	}

	outcome, err := s.exchanger.Exchange(ctx, sideOf(initChar.ID, initOffer), sideOf(targetChar.ID, targetOffer))
	if err != nil {
		s.logger.Warn("Trade exchange refused",
			zap.Int64("trade_id", session.ID),
			zap.Int64("initiator_id", session.InitiatorID),
			zap.Int64("target_id", session.TargetID),
			zap.Error(err))
		return nil, errNothingMoved
	}
	return outcome, nil
}

func (s *Service) validateTradeItems(ctx context.Context, ownerID int64, items map[int]*offeredItem) error {
	for _, slot := range sortedItemSlots(items) {
		entry := items[slot]
		it, err := s.itemRepo.FindByID(ctx, entry.ItemID)
		if err != nil {
			return errItemGone
		}
		if it.CharacterID != ownerID {
			return errItemGone
		}
		if it.SlotType != domainitem.SlotTypeBag {
			return errItemGone
		}
		if it.IsBound {
			return errItemBound
		}
		if ItemMark(it) != entry.Mark {
			return errItemChanged
		}
	}
	return nil
}

func (s *Service) ensureBagCapacity(ctx context.Context, char *domainchar.Character, incomingItemCount int) error {
	if incomingItemCount <= 0 {
		return nil
	}
	maxSlots := char.MaxBagSlots()
	if maxSlots <= 0 || maxSlots > domainitem.DefaultBagSlots {
		maxSlots = domainitem.DefaultBagSlots
	}
	currentCount, err := s.itemRepo.CountBySlotType(ctx, char.ID, domainitem.SlotTypeBag)
	if err != nil {
		return err
	}
	if currentCount+incomingItemCount > maxSlots {
		return errBagFull
	}
	return nil
}

func toItemDTOList(items []*domainitem.Item) []interface{} {
	out := make([]interface{}, 0, len(items))
	for _, it := range items {
		if it == nil {
			continue
		}
		out = append(out, it.ToDTO())
	}
	return out
}

func toItemDTOMapList(items []*domainitem.Item) []map[string]interface{} {
	out := make([]map[string]interface{}, 0, len(items))
	for _, it := range items {
		if it == nil {
			continue
		}
		out = append(out, it.ToDTO())
	}
	return out
}

func (s *Service) ensurePetCapacity(ctx context.Context, char *domainchar.Character, incoming int, outgoing int) error {
	if incoming <= 0 {
		return nil
	}
	count, err := s.petRepo.Count(ctx, char.ID)
	if err != nil {
		return err
	}
	if count-outgoing+incoming > PetPlaces(char) {
		return errPetsFull
	}
	return nil
}

func sideOf(charID int64, offer *tradeOffer) Side {
	side := Side{CharacterID: charID, Money: offer.Money, Gold: offer.Gold, ItemIDs: offeredItemIDs(offer.Items), ItemMarks: map[int64]string{}, PetMarks: map[int64]string{}}
	for _, entry := range offer.Items {
		side.ItemMarks[entry.ItemID] = entry.Mark
	}
	for _, petID := range offer.PetIDs {
		if entry := offer.Pets[petID]; entry != nil {
			side.PetIDs = append(side.PetIDs, petID)
			side.PetMarks[petID] = entry.Mark
		}
	}
	return side
}
