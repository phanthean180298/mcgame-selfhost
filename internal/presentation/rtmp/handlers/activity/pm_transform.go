// The daily shape of VIP: the figure of a creature until midnight. The player is told why the figure changed and until
// when, and a timer shows the own figure again; after a restart of the server that happens on the next map or login.
package activity

import (
	"context"
	"sort"
	"strconv"
	"time"

	domainchar "mcgame-server/internal/domain/character"
	"mcgame-server/internal/gamedata/models"
	"mcgame-server/internal/infrastructure/rtmp"

	"go.uber.org/zap"
)

const (
	pmTransformReason     = "đặc quyền VIP \"Mỗi ngày biến hình 1 lần\""
	pmTransformEndMargin  = time.Second
	pmTransformEndTimeout = 10 * time.Second
)

func (h *Handler) endPMTransformLater(characterID int64, expiresAt time.Time) {
	time.AfterFunc(time.Until(expiresAt)+pmTransformEndMargin, func() { h.endPMTransform(characterID) })
}

func (h *Handler) endPMTransform(characterID int64) {
	if h.rtmpServer == nil || h.itemService == nil {
		return
	}
	id := strconv.FormatInt(characterID, 10)
	conn := h.rtmpServer.GetConnectionByCharacterID(id)
	if conn == nil {
		return
	}
	ctx, cancel := context.WithTimeout(context.Background(), pmTransformEndTimeout)
	defer cancel()
	char, err := h.characterRepo.FindByID(ctx, characterID)
	if err != nil {
		h.logger.Warn("VIP shape end not shown", zap.Int64("character_id", characterID), zap.Error(err))
		return
	}
	if _, changed := char.ActivePMTransformResCode(time.Now()); changed {
		return
	}
	h.sendPMTransformCallbacks(&rtmp.RPCContext{Context: ctx, Connection: conn, ConnID: conn.ID, CharacterID: id}, char, h.itemService.ResolveCharacterResCode(ctx, char))
	_ = conn.SendCallback("onSystemMidMsgOrNote", domainchar.ShapeOverNote)
}

func (h *Handler) sendPMTransformCallbacks(ctx *rtmp.RPCContext, char *domainchar.Character, resCode int64) {
	if h == nil || ctx == nil || ctx.Connection == nil || char == nil || resCode <= 0 {
		return
	}
	payload := map[string]interface{}{
		"id":  char.ID,
		"res": resCode,
	}
	_ = ctx.Connection.SendCallback("onSetRes", payload)
	if h.rtmpServer != nil {
		if mapID, _ := ctx.Connection.GetSceneInfo(); mapID > 0 {
			h.rtmpServer.GetSceneManager().BroadcastToScene(ctx.Connection.GetChannelID(), mapID, ctx.ConnID, "onSetRes", payload)
		}
	}
}

func pmTransformExpiryAt(now time.Time) time.Time {
	base := now
	if base.IsZero() {
		base = time.Now()
	}
	next := time.Date(base.Year(), base.Month(), base.Day()+1, 0, 0, 0, 0, base.Location())
	return next
}

func pmTransformResCodeFromCreatures(manager interface {
	GetAllCreatures() []*models.CreatureTemplate
}, characterID int64, now time.Time) (int64, bool) {
	if manager == nil {
		return 0, false
	}
	creatures := manager.GetAllCreatures()
	if len(creatures) == 0 {
		return 0, false
	}

	resCodes := make([]int64, 0, len(creatures))
	seen := make(map[int64]struct{}, len(creatures))
	for _, tpl := range creatures {
		if tpl == nil || tpl.ID <= 0 || tpl.ResCode <= 0 {
			continue
		}
		if int(tpl.ShowAble) != 1 {
			continue
		}
		resCode := int64(tpl.ResCode)
		if _, exists := seen[resCode]; exists {
			continue
		}
		seen[resCode] = struct{}{}
		resCodes = append(resCodes, resCode)
	}

	if len(resCodes) == 0 {
		return 0, false
	}
	sort.Slice(resCodes, func(i, j int) bool {
		return resCodes[i] < resCodes[j]
	})

	daySeed := now.Year()*1000 + now.YearDay() + int(characterID)
	return resCodes[daySeed%len(resCodes)], true
}
