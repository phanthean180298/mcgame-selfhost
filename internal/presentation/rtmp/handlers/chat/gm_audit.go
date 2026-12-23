// Logs a GM chat command before it runs and marks its changes with the GM's name in the ledger.
// The command is refused when the log cannot be written.
package chat

import (
	"encoding/json"
	"fmt"

	"go.uber.org/zap"

	"mcgame-server/internal/domain/audit"
	"mcgame-server/internal/infrastructure/rtmp"
)

func (h *Handler) beginGMCommand(ctx *rtmp.RPCContext, characterID int64, command, message string) bool {
	if h.gmLog == nil {
		return true
	}
	payload, err := json.Marshal(map[string]string{"message": message})
	if err != nil {
		return false
	}
	action := audit.GMAction{
		Actor:    fmt.Sprintf("character:%d", characterID),
		Source:   audit.SourceGameChat,
		Action:   command,
		TargetID: characterID,
		Payload:  payload,
	}
	if _, err := h.gmLog.Begin(ctx.Context, action); err != nil {
		h.logger.Error("GM command refused: gm log failed", zap.Int64("character_id", characterID), zap.Error(err))
		_ = h.sendCallback(ctx.Connection, "onSystemMidMsgOrNote", "Không ghi được nhật ký GM, lệnh bị từ chối")
		return false
	}
	ctx.Context = audit.WithReason(ctx.Context, action.LedgerReason())
	return true
}
