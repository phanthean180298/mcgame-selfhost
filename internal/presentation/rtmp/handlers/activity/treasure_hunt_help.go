// Open-sourced by BaoLT

// Friends freeing each other from a trap on the Secret Realm board. An answer counts only for a request
// the server itself passed on, once, within five minutes.
package activity

import (
	"context"
	"errors"
	"strconv"
	"time"

	"mcgame-server/internal/application/treasurehunt"
	domainchar "mcgame-server/internal/domain/character"
	"mcgame-server/internal/infrastructure/rtmp"
	pkgerrors "mcgame-server/pkg/errors"

	"go.uber.org/zap"
)

func (h *Handler) onlineHuntFriends(ctx context.Context, characterID int64) (map[int64]string, error) {
	online := map[int64]string{}
	if h.friends == nil {
		return online, nil
	}
	friends, err := h.friends.GetFriendList(ctx, characterID)
	if err != nil {
		return nil, err
	}
	for _, friend := range friends {
		id, known := friend["otherId"].(int64)
		name, _ := friend["name"].(string)
		if known && h.rtmpServer != nil && h.rtmpServer.IsCharacterOnline(strconv.FormatInt(id, 10)) {
			online[id] = name
		}
	}
	return online, nil
}

func (h *Handler) listHuntFriends(ctx *rtmp.RPCContext, character *domainchar.Character, _ []interface{}) (interface{}, error) {
	online, err := h.onlineHuntFriends(ctx.Context, character.ID)
	if err != nil {
		return nil, err
	}
	rows := make([]interface{}, 0, len(online))
	for id, name := range online {
		rows = append(rows, map[string]interface{}{"cid": id, "name": name})
	}
	return nil, ctx.Connection.SendCallback("onGetOnlFriend", rows)
}

func (h *Handler) askHuntHelp(ctx *rtmp.RPCContext, character *domainchar.Character, args []interface{}) (interface{}, error) {
	numbers, err := fairNumbers(args, 1)
	if err != nil {
		return nil, err
	}
	friend := int64(numbers[0])
	online, err := h.onlineHuntFriends(ctx.Context, character.ID)
	if err != nil {
		return nil, err
	}
	conn := h.huntConnection(friend)
	if _, known := online[friend]; !known || conn == nil {
		return nil, ctx.Connection.SendCallback("onSystemSay", "Bạn bè không trực tuyến")
	}
	h.huntHelps.Store(huntHelp{character.ID, friend}, time.Now())
	return nil, conn.SendCallback("OnSTHForHelp", character.Name, character.ID)
}

func (h *Handler) answerHuntHelp(ctx *rtmp.RPCContext, character *domainchar.Character, args []interface{}) (interface{}, error) {
	numbers, err := fairNumbers(args, 1)
	if err != nil {
		return nil, err
	}
	if len(args) < 2 {
		return nil, pkgerrors.ErrInvalidInput
	}
	asker := int64(numbers[0])
	asked, found := h.huntHelps.LoadAndDelete(huntHelp{asker, character.ID})
	if !found || time.Since(asked.(time.Time)) > huntHelpLife {
		return nil, nil
	}
	if accepted, _ := args[1].(bool); !accepted {
		return nil, nil
	}
	if _, err := h.hunt.Release(ctx.Context, asker); err != nil {
		if !errors.Is(err, treasurehunt.ErrFree) {
			h.logger.Error("treasure hunt friend not freed", zap.Int64("character_id", asker), zap.Error(err))
		}
		return nil, nil
	}
	if conn := h.huntConnection(asker); conn != nil {
		return nil, conn.SendCallback("STHcancelTripResult")
	}
	return nil, nil
}
