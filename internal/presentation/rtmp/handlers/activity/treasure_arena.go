// "Đoạt Bảo Kỳ Binh": npc 47 lets players into the arena, the clock of the event talks to them here, and the chests are
// opened here. The chest is the one of npc 1564. Its prize goes to the bag, or by mail when the bag is full after all.
package activity

import (
	"context"
	"errors"
	"slices"
	"strconv"

	"mcgame-server/internal/application/treasurearena"
	"mcgame-server/internal/domain/eventplan"
	domainitem "mcgame-server/internal/domain/item"
	"mcgame-server/internal/infrastructure/rtmp"
	pkgerrors "mcgame-server/pkg/errors"

	"go.uber.org/zap"
)

const (
	treasureKeeper   = 47
	treasureChestNPC = 1564
	treasureWin      = "treasure_win"
	treasureGuide    = "1. Đấu trường mở {days} từ {open} đến {close}, từ cấp 40\n" +
		"2. Từ {open} đến {+15} có thể tùy ý ra vào, sau đó cửa đóng và không ai vào được nữa\n" +
		"3. Khi cửa đã đóng, hãy đánh bại những người khác. Người thua bị loại, không mất gì thêm\n" +
		"4. Khi chỉ còn một người, hoặc 10 phút trước khi kết thúc, người bị loại rời đấu trường và rương bảo vật xuất hiện\n" +
		"5. Ai còn trụ lại đều được mở rương, mỗi rương chỉ mở được một lần"
)

var treasureMessages = map[error]string{
	treasurearena.ErrClosed: "Đấu trường mở lúc {open} {days}",
	treasurearena.ErrLate:   "Cửa đấu trường đã đóng, không thể vào nữa",
	treasurearena.ErrLevel:  "Cần đạt cấp 40 trở lên",
	treasurearena.ErrGone:   "Rương này đã có người mở",
	treasurearena.ErrNotIn:  "Chỉ người còn trụ lại mới được mở rương",
	errMirageFar:            "Mục tiêu quá xa",
	pkgerrors.ErrInBattle:   "Không thể thao tác khi đang chiến đấu",
}

type treasureStage struct{ *Handler }

func (h *Handler) StartTreasureArena(ctx context.Context, event *treasurearena.Event) {
	h.treasureArena = event
	go event.Run(ctx, treasureStage{h})
}

func (h *Handler) refuseTreasure(ctx *rtmp.RPCContext, err error) error {
	for known, text := range treasureMessages {
		if errors.Is(err, known) {
			return ctx.Connection.SendCallback("onSystemSay", eventplan.Fill(eventplan.TreasureArena, text))
		}
	}
	if errors.Is(err, pkgerrors.ErrInventoryFull) {
		return ctx.Connection.SendCallback("onSystemSay", bagFullText)
	}
	h.logger.Error("treasure arena request failed", zap.String("character_id", ctx.CharacterID), zap.Error(err))
	return ctx.Connection.SendCallback("onSystemSay", "Thao tác chưa thành công, hãy thử lại")
}

func (h *Handler) ShowTreasureArenaGuide(ctx *rtmp.RPCContext) error {
	return ctx.Connection.SendCallback("onNpcMsg", treasureKeeper, eventplan.Fill(eventplan.TreasureArena, treasureGuide))
}

func (h *Handler) EnterTreasureArena(ctx *rtmp.RPCContext) error {
	character, err := h.gamePlayer(ctx, "EnterTreasureArena")
	if err != nil {
		return err
	}
	npc := h.gameData.GetNPC(treasureKeeper)
	mapID, _ := ctx.Connection.GetSceneInfo()
	switch {
	case h.treasureArena == nil || npc == nil:
		err = pkgerrors.ErrSystemError
	case ctx.Connection.IsInBattle():
		err = pkgerrors.ErrInBattle
	case int(npc.PosMapID) != mapID || !h.mazeTravel.NearPoint(ctx, character.ID, int(npc.PosX), int(npc.PosY)):
		err = errMirageFar
	default:
		err = h.treasureArena.Enter(character.ID, character.Level, ctx.Connection.GetChannelID())
	}
	if err == nil {
		err = h.goToEvent(ctx, character.ID, treasurearena.MapID)
	}
	if err != nil {
		return h.refuseTreasure(ctx, err)
	}
	return nil
}

func (h *Handler) showTreasureArena(connection *rtmp.Connection, characterID int64, mapID int) {
	if h.treasureArena == nil || connection == nil || mapID != treasurearena.MapID {
		return
	}
	if !h.treasureArena.MayStay(characterID, connection.GetChannelID()) {
		treasureStage{h}.SendHome([]int64{characterID})
		return
	}
	for _, chest := range h.treasureArena.Chests(characterID) {
		h.sendTreasureChest(connection, chest)
	}
}

func (h *Handler) sendTreasureChest(connection *rtmp.Connection, chest treasurearena.Chest) {
	npc := h.gameData.GetNPC(treasureChestNPC)
	if npc == nil {
		return
	}
	_ = connection.SendCallback("onNpcOn", map[string]interface{}{
		"id": chest.ID, "nid": treasureChestNPC, "x": chest.X, "y": chest.Y, "name": npc.Name, "resCode": int64(npc.ResCode),
	})
}

func (h *Handler) openTreasureChest(ctx *rtmp.RPCContext, id int) error {
	character, err := h.gamePlayer(ctx, "openTreasureChest")
	if err != nil {
		return err
	}
	if ctx.Connection.IsInBattle() {
		return h.refuseTreasure(ctx, pkgerrors.ErrInBattle)
	}
	free, err := h.itemService.GetBagRemainingSlots(ctx.Context, character.ID)
	if err == nil && free < 1 {
		err = pkgerrors.ErrInventoryFull
	}
	if err != nil {
		return h.refuseTreasure(ctx, err)
	}
	chest, err := h.treasureArena.Claim(character.ID, id)
	if err != nil {
		return h.refuseTreasure(ctx, err)
	}
	if mapID, _ := ctx.Connection.GetSceneInfo(); mapID != treasurearena.MapID || !h.mazeTravel.NearPoint(ctx, character.ID, chest.X, chest.Y) {
		err = errMirageFar
	} else {
		err = h.giveTreasureArenaPrize(ctx, character.ID, chest)
	}
	if err != nil {
		h.treasureArena.PutBack(id)
		return h.refuseTreasure(ctx, err)
	}
	h.tellOnMap(h.treasureArena.Opened(id), treasurearena.MapID, "onNpcOff", id)
	return nil
}

func (h *Handler) giveTreasureArenaPrize(ctx *rtmp.RPCContext, characterID int64, chest treasurearena.Chest) error {
	added, err := h.itemService.AddItemWithBindAndColor(ctx.Context, characterID, chest.Item, domainitem.ItemTypeConsumable, chest.Count, true, chest.Level-1)
	if err != nil {
		return err
	}
	h.sendPMGrantedItemCallbacks(ctx, characterID, added, "")
	return nil
}

func (s treasureStage) Here(id int64) (channel int, here, fighting bool) {
	connection := s.rtmpServer.GetConnectionByCharacterID(strconv.FormatInt(id, 10))
	if connection == nil {
		return 0, false, false
	}
	mapID, _ := connection.GetSceneInfo()
	return connection.GetChannelID(), mapID == treasurearena.MapID, connection.IsInBattle()
}

func (s treasureStage) Phase(phase treasurearena.Phase) {
	if phase == treasurearena.Entry {
		s.rtmpServer.BroadcastToAll("onSystemMidMsg", eventplan.Fill(eventplan.TreasureArena, "Đấu Trường Đoạt Bảo đã mở cửa, hãy gặp Sứ Giả Đoạt Bảo Kỳ Binh ở Đông Huyền Thành trước {+15}"))
	}
}

func (s treasureStage) Tell(ids []int64, text string) {
	s.tellOnMap(ids, treasurearena.MapID, "onSystemMidMsg", text)
}

func (s treasureStage) SendHome(ids []int64) []int64 {
	return slices.DeleteFunc(slices.Clone(ids), func(id int64) bool {
		caller := s.callerOf(id)
		if caller == nil {
			return true
		}
		if mapID, _ := caller.Connection.GetSceneInfo(); mapID != treasurearena.MapID {
			return true
		}
		if caller.Connection.IsInBattle() {
			return false
		}
		if err := s.goToEvent(caller, id, homeMap); err != nil {
			s.logger.Warn("player left in the treasure arena", zap.Int64("character_id", id), zap.Error(err))
			return false
		}
		return true
	})
}

func (s treasureStage) Appear(viewers []int64, chests []treasurearena.Chest) {
	for _, id := range viewers {
		if caller := s.callerOf(id); caller != nil {
			if mapID, _ := caller.Connection.GetSceneInfo(); mapID != treasurearena.MapID {
				continue
			}
			for _, chest := range chests {
				s.sendTreasureChest(caller.Connection, chest)
			}
		}
	}
}

func (s treasureStage) Won(ids []int64) {
	for _, id := range ids {
		s.tally.Count(id, treasureWin, 0, 1)
	}
}
