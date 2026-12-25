// Open-sourced by BaoLT

package auth

import (
	"strconv"

	"mcgame-server/internal/infrastructure/rtmp"
	rtmputils "mcgame-server/internal/presentation/rtmp/utils"
	pkgerrors "mcgame-server/pkg/errors"

	"github.com/google/uuid"
	"go.uber.org/zap"
)

func (h *Handler) GetTodayOnlineTime(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	h.logger.Debug("GetTodayOnlineTime received",
		zap.Uint32("conn_id", ctx.ConnID))

	return 0, nil
}

func (h *Handler) SetBp(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	if len(args) < 1 {
		return nil, pkgerrors.ErrInvalidArgs
	}

	playerInFront, ok := parseBoolSettingArg(args[0])
	if !ok {
		return nil, pkgerrors.ErrInvalidArgs
	}

	if ctx.Connection != nil {
		ctx.Connection.SetPlayerInFront(playerInFront)
	}

	h.logger.Debug("SetBp received",
		zap.Uint32("conn_id", ctx.ConnID),
		zap.Int("arg_count", len(args)),
		zap.Bool("player_in_front", playerInFront))

	return map[string]interface{}{"success": true}, nil
}

func parseBoolSettingArg(arg interface{}) (bool, bool) {
	switch v := arg.(type) {
	case bool:
		return v, true
	case float64:
		return v != 0, true
	case float32:
		return v != 0, true
	case int:
		return v != 0, true
	case int64:
		return v != 0, true
	case string:
		if v == "true" || v == "1" {
			return true, true
		}
		if v == "false" || v == "0" {
			return false, true
		}
	}

	return false, false
}

func (h *Handler) SaveGuideLog(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	if len(args) < 1 {
		return nil, nil
	}

	guideID, ok := parseIntArg(args[0])
	if !ok || ctx.CharacterID == "" {
		return nil, nil
	}

	charID, err := strconv.ParseInt(ctx.CharacterID, 10, 64)
	if err != nil {
		return nil, nil
	}

	err = h.charService.SaveGuideLog(ctx.Context, charID, guideID)
	if err != nil {
		h.logger.Error("Failed to save guide log", zap.Error(err), zap.Int64("charID", charID), zap.Int("guideID", guideID))
	}

	return nil, nil
}

func (h *Handler) SetDeletePass(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	if len(args) < 1 {
		return "Lỗi tham số", nil
	}

	accountIDStr := ctx.AccountID
	if accountIDStr == "" {
		return "Chưa đăng nhập", nil
	}

	accountID, err := uuid.Parse(accountIDStr)
	if err != nil {
		return "Lỗi xác thực", nil
	}

	var newPassHash string
	var oldPassHash string

	if len(args) >= 1 {
		if typed, ok := args[0].(string); ok {
			newPassHash = typed
		}
	}

	if len(args) >= 2 {
		if typed, ok := args[1].(string); ok {
			oldPassHash = typed
		}
	}

	h.logger.Info("SetDeletePass called", zap.String("accountID", accountIDStr))

	account, err := h.accountRepo.FindByID(ctx.Context, accountID)
	if err != nil {
		h.logger.Error("SetDeletePass: account not found", zap.Error(err))
		return "Tài khoản không tồn tại", nil
	}

	if oldPassHash == "" {
		return "Vui lòng nhập mật khẩu cũ!", nil
	}
	if !account.CheckSecondaryPassword(oldPassHash) {
		h.logger.Warn("SetDeletePass: incorrect old password")
		return "Mật khẩu cũ không đúng! Nếu chưa đổi lần nào, mật khẩu cũ là 123456.", nil
	}

	if newPassHash != "" {
		if err := account.SetSecondaryPassword(newPassHash); err != nil {
			return "Mật khẩu cấp 2 không hợp lệ", nil
		}
		if err := h.accountRepo.Update(ctx.Context, account); err != nil {
			h.logger.Error("SetDeletePass: failed to update account", zap.Error(err))
			return "Lỗi hệ thống khi cập nhật", nil
		}
		if err := rtmputils.CacheSecondaryPassword(ctx.Connection, newPassHash); err != nil {
			h.logger.Error("SetDeletePass: failed to sync client password", zap.Error(err))
		}
	}

	return "", nil
}
