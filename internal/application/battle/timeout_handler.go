// Open-sourced by BaoLT

// TurnTimeoutHandler processes battles when players fail to submit commands in time.
// Submits a timeout action and processes the round automatically.
// The commands the others already gave are carried out as usual, items and catching included.
// Returns the RoundResult so callers can send battle callbacks.
package battle

import (
	"context"
	"errors"
	"sync"

	"mcgame-server/internal/domain/combat"

	"go.uber.org/zap"
)

type TimeoutHandler struct {
	skillGetter combat.SkillGetter
	logger      *zap.Logger

	mu      sync.RWMutex
	items   combat.ItemHandler
	catches combat.CatchHandler
}

func NewTimeoutHandler(logger *zap.Logger) *TimeoutHandler {
	return &TimeoutHandler{logger: logger}
}

func (h *TimeoutHandler) SetSkillGetter(sg combat.SkillGetter) {
	h.skillGetter = sg
}

func (h *TimeoutHandler) SetCommandHandlers(items combat.ItemHandler, catches combat.CatchHandler) {
	h.mu.Lock()
	defer h.mu.Unlock()
	h.items, h.catches = items, catches
}

func (h *TimeoutHandler) commandHandlers() (combat.ItemHandler, combat.CatchHandler) {
	h.mu.RLock()
	defer h.mu.RUnlock()
	return h.items, h.catches
}

func (h *TimeoutHandler) HandleTurnTimeout(
	ctx context.Context,
	battle *combat.Battle,
	participantID string,
) (*combat.RoundResult, error) {
	if battle == nil {
		return nil, errors.New("battle is nil")
	}
	if participantID == "" {
		return nil, errors.New("participantID is empty")
	}

	processor := combat.NewTurnProcessor(battle, h.skillGetter)
	items, catches := h.commandHandlers()
	if items != nil {
		processor.SetItemHandler(items)
	}
	if catches != nil {
		processor.SetCatchHandler(catches)
	}
	for _, command := range battle.GetPendingCommands() {
		processor.SetCommand(command)
	}

	missingActors := battle.MissingPlayerCommandActors(battle.GetPendingCommands())
	for _, actorID := range missingActors {
		processor.SetCommand(&combat.BattleCommand{
			ActorID:    actorID,
			ActionType: combat.ClientActionTimeout,
		})
	}

	battle.ClearPendingCommands()
	result := processor.ProcessRound()

	h.logger.Info("Turn timeout processed",
		zap.String("battle_id", battle.ID),
		zap.String("participant_id", participantID),
		zap.Int("round", result.Round),
		zap.Bool("battle_ended", result.BattleEnded))

	return result, nil
}
