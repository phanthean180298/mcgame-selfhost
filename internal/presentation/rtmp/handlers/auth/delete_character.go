// Open-sourced by BaoLT

// Deleting a character on the selection screen. The second password is needed, nothing is erased: the
// character is only marked, cannot enter the game, and its owner can restore it at any time.
package auth

import (
	"context"
	"encoding/json"
	"time"

	appchar "mcgame-server/internal/application/character"
	domainactivity "mcgame-server/internal/domain/activity"
	"mcgame-server/internal/infrastructure/rtmp"
	rtmputils "mcgame-server/internal/presentation/rtmp/utils"
	pkgerrors "mcgame-server/pkg/errors"

	"github.com/google/uuid"
	"go.uber.org/zap"
)

const (
	deletionState = "character_deleted"
	restoreTime   = 7 * 24 * time.Hour
)

type deletion struct {
	Deleted bool      `json:"deleted"`
	At      time.Time `json:"at"`
}

func (h *Handler) SetDeletionStates(states domainactivity.States) {
	h.deletions = states
}

func (h *Handler) isDeleted(ctx context.Context, characterID int64) (bool, error) {
	if h.deletions == nil {
		return false, nil
	}
	_, mark, err := h.readDeletion(ctx, characterID)
	return mark.Deleted, err
}

func (h *Handler) readDeletion(ctx context.Context, characterID int64) (int, deletion, error) {
	var mark deletion
	version, raw, err := h.deletions.Get(ctx, characterID, deletionState)
	if err != nil {
		return 0, mark, err
	}
	if len(raw) > 0 {
		err = json.Unmarshal(raw, &mark)
	}
	return version, mark, err
}

func (h *Handler) markDeletion(ctx *rtmp.RPCContext, arg interface{}, deleted bool) error {
	characterID, ok := parseInt64Arg(arg)
	if !ok || h.deletions == nil {
		return pkgerrors.ErrInvalidArgs
	}
	accountID, err := uuid.Parse(ctx.AccountID)
	if err != nil {
		return pkgerrors.ErrUnauthorized
	}
	if _, err := h.charService.Select(ctx.Context, &appchar.SelectRequest{AccountID: accountID, CharacterID: characterID}); err != nil {
		return err
	}
	version, mark, err := h.readDeletion(ctx.Context, characterID)
	if err != nil || mark.Deleted == deleted {
		return err
	}
	state, err := json.Marshal(deletion{Deleted: deleted, At: time.Now()})
	if err != nil {
		return err
	}
	saved, err := h.deletions.Save(ctx.Context, characterID, deletionState, version, state)
	if err != nil {
		return err
	}
	if !saved {
		return pkgerrors.ErrSystemError
	}
	h.logger.Info("character deletion changed", zap.Int64("character_id", characterID), zap.String("account_id", ctx.AccountID), zap.Bool("deleted", deleted))
	return nil
}

func (h *Handler) StartDeleteChar(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	if len(args) < 2 {
		return nil, pkgerrors.ErrInvalidArgs
	}
	password, _ := args[1].(string)
	if err := rtmputils.VerifySecondaryPassword(ctx.Context, h.accountRepo, ctx.AccountID, password); err != nil {
		h.logger.Warn("character deletion refused", zap.String("account_id", ctx.AccountID), zap.Error(err))
		return nil, rtmputils.NotifySecondaryPasswordFailure(ctx.Connection)
	}
	return nil, h.changeDeletion(ctx, args[0], true)
}

func (h *Handler) RestoreChar(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	if len(args) < 2 {
		return nil, pkgerrors.ErrInvalidArgs
	}
	return nil, h.changeDeletion(ctx, args[1], false)
}

func (h *Handler) changeDeletion(ctx *rtmp.RPCContext, characterID interface{}, deleted bool) error {
	if err := h.markDeletion(ctx, characterID, deleted); err != nil {
		h.logger.Warn("character deletion not changed", zap.String("account_id", ctx.AccountID), zap.Error(err))
		_ = ctx.Connection.SendCallback("a", "Không thể thực hiện, vui lòng thử lại.")
	}
	h.sendCharacterListCallback(ctx)
	return nil
}

func (h *Handler) showDeletion(ctx context.Context, characterID int64, entry map[string]interface{}) {
	if h.deletions == nil {
		return
	}
	_, mark, err := h.readDeletion(ctx, characterID)
	if err != nil {
		h.logger.Error("character deletion not read", zap.Int64("character_id", characterID), zap.Error(err))
		return
	}
	if mark.Deleted {
		entry["delTime"] = mark.At.Add(restoreTime).Unix()
	}
}
