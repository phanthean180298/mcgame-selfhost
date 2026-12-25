// Open-sourced by BaoLT

// Trade service handles in-memory trade sessions. The exchange itself is one Exchanger call that
// either moves everything on both sides or nothing.
package trade

import (
	"context"
	"time"

	pkgerrors "mcgame-server/pkg/errors"

	"go.uber.org/zap"
)

func NewService(charRepo CharacterRepository, itemRepo ItemRepository, petRepo PetRepository, exchanger Exchanger, logger *zap.Logger) *Service {
	return &Service{
		charRepo:    charRepo,
		itemRepo:    itemRepo,
		petRepo:     petRepo,
		exchanger:   exchanger,
		logger:      logger,
		sessions:    make(map[int64]*tradeSession),
		byCharacter: make(map[int64]int64),
		nextTradeID: time.Now().UnixMilli(),
	}
}

func (s *Service) StartTrade(ctx context.Context, initiatorID int64, targetID int64) (*StartResult, error) {
	if initiatorID <= 0 || targetID <= 0 {
		return nil, pkgerrors.ErrInvalidInput
	}
	if initiatorID == targetID {
		return nil, errSelf
	}
	if _, err := s.charRepo.FindByID(ctx, initiatorID); err != nil {
		return nil, err
	}
	if _, err := s.charRepo.FindByID(ctx, targetID); err != nil {
		return nil, err
	}

	s.mu.Lock()
	defer s.mu.Unlock()

	if _, exists := s.byCharacter[initiatorID]; exists {
		return nil, errBusy
	}
	if _, exists := s.byCharacter[targetID]; exists {
		return nil, errOtherBusy
	}

	s.nextTradeID++
	tradeID := s.nextTradeID

	session := &tradeSession{
		ID:          tradeID,
		InitiatorID: initiatorID,
		TargetID:    targetID,
		CreatedAt:   time.Now(),
		Offers: map[int64]*tradeOffer{
			initiatorID: {
				PetIDs: normalizePetIDs(nil),
				Items:  make(map[int]*offeredItem),
			},
			targetID: {
				PetIDs: normalizePetIDs(nil),
				Items:  make(map[int]*offeredItem),
			},
		},
	}

	s.sessions[tradeID] = session
	s.byCharacter[initiatorID] = tradeID
	s.byCharacter[targetID] = tradeID

	s.logger.Info("Trade session started",
		zap.Int64("trade_id", tradeID),
		zap.Int64("initiator_id", initiatorID),
		zap.Int64("target_id", targetID))

	return &StartResult{
		TradeID:     tradeID,
		InitiatorID: initiatorID,
		TargetID:    targetID,
	}, nil
}

func (s *Service) StopTrade(ctx context.Context, charID int64) (*StopResult, error) {
	s.mu.Lock()
	defer s.mu.Unlock()

	session, err := s.getSessionByCharacterLocked(charID)
	if err != nil || session.Executing {
		return nil, nil
	}

	result := &StopResult{
		TradeID:             session.ID,
		InitiatorID:         session.InitiatorID,
		TargetID:            session.TargetID,
		StoppedBy:           charID,
		RestoredByCharacter: buildOfferRestores(session),
	}

	s.detachSessionLocked(session.ID)

	s.logger.Info("Trade session stopped",
		zap.Int64("trade_id", result.TradeID),
		zap.Int64("stopped_by", charID),
		zap.Int64("initiator_id", result.InitiatorID),
		zap.Int64("target_id", result.TargetID))

	return result, nil
}

func (s *Service) getSessionByCharacterLocked(charID int64) (*tradeSession, error) {
	tradeID, exists := s.byCharacter[charID]
	if !exists {
		return nil, errNoTrade
	}
	session, exists := s.sessions[tradeID]
	if !exists {
		return nil, errNoTrade
	}
	return session, nil
}

func (s *Service) detachSessionLocked(tradeID int64) {
	session, exists := s.sessions[tradeID]
	if !exists {
		return
	}
	delete(s.byCharacter, session.InitiatorID)
	delete(s.byCharacter, session.TargetID)
	delete(s.sessions, tradeID)
}

func cloneSession(source *tradeSession) *tradeSession {
	if source == nil {
		return nil
	}
	offers := make(map[int64]*tradeOffer, len(source.Offers))
	for charID, offer := range source.Offers {
		offers[charID] = cloneOffer(offer)
	}
	return &tradeSession{
		ID:          source.ID,
		InitiatorID: source.InitiatorID,
		TargetID:    source.TargetID,
		CreatedAt:   source.CreatedAt,
		Offers:      offers,
		Executing:   source.Executing,
	}
}

func (s *tradeSession) otherParty(charID int64) int64 {
	if charID == s.InitiatorID {
		return s.TargetID
	}
	return s.InitiatorID
}
