// Open-sourced by BaoLT

// What a player sees on a floor of the mirage, the clock of the event, its ranking and the charms.
package activity

import (
	"context"
	"errors"
	"slices"
	"strconv"

	appbuff "mcgame-server/internal/application/buff"
	"mcgame-server/internal/application/mirage"
	domainbuff "mcgame-server/internal/domain/buff"
	"mcgame-server/internal/domain/eventplan"
	"mcgame-server/internal/infrastructure/rtmp"
	pkgerrors "mcgame-server/pkg/errors"

	"go.uber.org/zap"
)

const mirageRankRows = 10

var (
	errMirageNoRival = errors.New("no other team on this floor")
	mirageBuffs      = map[int]int{mirage.ExpCharm: 2860, mirage.PowerCharm: 2859, mirage.HealthCharm: 2861}
)

type mirageStage struct{ *Handler }

func (h *Handler) callerOf(id int64) *rtmp.RPCContext {
	key := strconv.FormatInt(id, 10)
	connection := h.rtmpServer.GetConnectionByCharacterID(key)
	if connection == nil {
		return nil
	}
	return &rtmp.RPCContext{Context: context.Background(), Connection: connection, CharacterID: key}
}

func (h *Handler) mirageView(thing mirage.Thing) map[string]interface{} {
	npc := h.gameData.GetNPC(thing.NPC)
	if npc == nil {
		return nil
	}
	return map[string]interface{}{"id": thing.ID, "nid": thing.NPC, "x": thing.X, "y": thing.Y, "name": npc.Name, "resCode": int64(npc.ResCode)}
}

func (h *Handler) showMirage(connection *rtmp.Connection, characterID int64, mapID int) {
	if h.mirage == nil || connection == nil || mirage.FloorOf(mapID) == 0 {
		return
	}
	if err := h.mirage.Racing(characterID); err != nil {
		ctx := &rtmp.RPCContext{Context: context.Background(), Connection: connection, CharacterID: strconv.FormatInt(characterID, 10)}
		if err := h.goToEvent(ctx, characterID, homeMap); err != nil {
			h.logger.Warn("player left on a mirage floor", zap.Int64("character_id", characterID), zap.Error(err))
		}
		return
	}
	if id, x, y, ok := h.mirage.Gate(characterID); ok {
		_ = connection.SendCallback("onCreateSceneItems", []interface{}{map[string]interface{}{
			"iData": map[string]interface{}{
				"id": id, "tid": mazeGateTID, "name": "Lên tầng " + strconv.Itoa(mirage.FloorOf(mapID)+1), "posMapId": mapID,
				"posX": x, "posY": y, "posDir": 0, "layer": 0, "colorCode": 0, "brightCode": 0,
			},
			"tData": map[string]interface{}{
				"id": mazeGateTID, "kind": 20, "type": 3, "resCode": int64(mazeGateRes), "colorCode": 0, "brightCode": 0,
			},
		}})
	}
	for _, thing := range h.mirage.Things(characterID) {
		if view := h.mirageView(thing); view != nil {
			_ = connection.SendCallback("onNpcOn", view)
		}
	}
}

func (s mirageStage) Phase(phase mirage.Phase) {
	if phase == mirage.Entry || phase == mirage.Closed {
		s.rtmpServer.BroadcastToAll("updateActivityList", s.buildStartedActListPayload())
	}
	messages := map[mirage.Phase]string{
		mirage.Entry:    "Ảo Cảnh Tầm Bảo đã mở, hãy gặp Sứ Giả Ảo Cảnh ở Đông Huyền Thành, {+30} bắt đầu",
		mirage.Playing:  "Ảo Cảnh Tầm Bảo bắt đầu, hãy gặp Sứ Giả Dịch Chuyển Ảo Cảnh để vào tầng 1",
		mirage.Finished: "Ảo Cảnh Tầm Bảo đã kết thúc, hãy nhận thưởng trước 23:59",
	}
	if message, ok := messages[phase]; ok {
		s.rtmpServer.BroadcastToAll("onSystemMidMsg", eventplan.Fill(eventplan.Mirage, message))
	}
}

func (s mirageStage) Appear(viewers []int64, mapID int, things []mirage.Thing) {
	for _, thing := range things {
		if view := s.mirageView(thing); view != nil {
			s.tellOnMap(viewers, mapID, "onNpcOn", view)
		}
	}
}

func (s mirageStage) SendHome(runners []int64) {
	for _, id := range runners {
		ctx := s.callerOf(id)
		if ctx == nil || ctx.Connection.IsInBattle() {
			continue
		}
		if mapID, _ := ctx.Connection.GetSceneInfo(); mirage.FloorOf(mapID) == 0 {
			continue
		}
		if err := s.goToEvent(ctx, id, homeMap); err != nil {
			s.logger.Warn("player not brought home from the mirage", zap.Int64("character_id", id), zap.Error(err))
		}
	}
}

func (h *Handler) MirageRank() []interface{} {
	rows := []interface{}{}
	if h.mirage == nil {
		return rows
	}
	for i, standing := range h.mirage.Rank() {
		if i == mirageRankRows {
			break
		}
		rows = append(rows, map[string]interface{}{"rank": i + 1, "name": standing.Name, "time": float64(standing.Time.UnixMilli())})
	}
	return rows
}

func (h *Handler) IsCharm(itemID int) bool {
	return isPassageBook(itemID) || h.mirage != nil && mirage.IsCharm(itemID)
}

func (h *Handler) UseCharm(ctx context.Context, characterID int64, itemID int) error {
	caller := h.callerOf(characterID)
	if caller == nil {
		return pkgerrors.ErrCannotUseItem
	}
	caller.Method = "UseCharm"
	if isPassageBook(itemID) {
		return h.usePassageBook(caller, characterID, itemID)
	}
	err := h.mirage.Racing(characterID)
	if mapID, _ := caller.Connection.GetSceneInfo(); err == nil && mirage.FloorOf(mapID) == 0 {
		err = mirage.ErrNotIn
	}
	if err == nil && caller.Connection.IsInBattle() {
		err = pkgerrors.ErrInBattle
	}
	if err == nil {
		err = h.applyCharm(caller, characterID, itemID)
	}
	if errors.Is(err, errMirageNoRival) {
		_ = caller.Connection.SendCallback("onSystemSay", "Không có đội khác trên cùng tầng")
		return pkgerrors.ErrCannotUseItem
	}
	if err != nil {
		_ = h.refuseMirage(caller, characterID, err)
		return pkgerrors.ErrCannotUseItem
	}
	return nil
}

func (h *Handler) applyCharm(caller *rtmp.RPCContext, characterID int64, itemID int) error {
	character, err := h.characterRepo.FindByID(caller.Context, characterID)
	if err != nil {
		return err
	}
	_, team, err := h.eventTeam(caller.Context, character)
	if err != nil {
		return err
	}
	switch itemID {
	case mirage.LureCharm:
		return h.lureMirage(characterID, team)
	case mirage.JumpCharm:
		return h.jumpMirage(h.mirage.Companions(characterID, team))
	case mirage.ExpCharm:
		h.mirage.Double(characterID)
		return h.addMirageBuff(caller, characterID, mirageBuffs[itemID])
	}
	for _, id := range h.mirage.Companions(characterID, team) {
		member := h.callerOf(id)
		if member == nil {
			continue
		}
		if err := h.addMirageBuff(member, id, mirageBuffs[itemID]); err != nil {
			return err
		}
	}
	return nil
}

func (h *Handler) addMirageBuff(caller *rtmp.RPCContext, characterID int64, buffID int) error {
	if h.buffService == nil {
		return pkgerrors.ErrSystemError
	}
	buff, err := h.buffService.AddOrRefresh(caller.Context, characterID, appbuff.AddRequest{
		BuffID: buffID, BuffType: domainbuff.TypePermanent, Source: "mirage", Duration: h.mirage.Left(),
	})
	if err != nil {
		return err
	}
	return caller.Connection.SendCallback("upLongBuff", h.buffService.BuildLongBuffPayload(buff))
}

func (h *Handler) freeOnFloor(id int64) *rtmp.RPCContext {
	caller := h.callerOf(id)
	if caller == nil || caller.Connection.IsInBattle() {
		return nil
	}
	if mapID, _ := caller.Connection.GetSceneInfo(); mirage.FloorOf(mapID) == 0 {
		return nil
	}
	return caller
}

func (h *Handler) jumpMirage(ids []int64) error {
	ids = slices.DeleteFunc(ids, func(id int64) bool { return h.freeOnFloor(id) == nil })
	mapID := h.mirage.Jump(ids)
	for _, id := range ids {
		caller := h.callerOf(id)
		if caller == nil {
			continue
		}
		h.tally.Count(id, "mirage_jump", int64(mirage.FloorOf(mapID)), 1)
		if err := h.goToEvent(caller, id, mapID); err != nil {
			h.logger.Warn("charm did not move a player", zap.Int64("character_id", id), zap.Error(err))
		}
	}
	return nil
}

func (h *Handler) lureMirage(characterID int64, team []int64) error {
	for _, id := range h.mirage.Rivals(characterID, team) {
		caller := h.freeOnFloor(id)
		if caller == nil {
			continue
		}
		rival, err := h.characterRepo.FindByID(caller.Context, id)
		if err != nil || rival.CurrentHP <= 0 {
			continue
		}
		battle, err := h.combatService.StartPVEBattleWithMultipleEnemies(context.Background(), id, 0, caller.Connection.GetChannelID(), h.trialEnemies(mirageFloor(mirage.Imp, rival.Level)), caller.Connection.IsPlayerInFront())
		if err != nil {
			return err
		}
		h.openMenuBattle(caller, id, battle)
		return caller.Connection.SendCallback("onSystemSay", "Dẫn Ma Phù đã triệu hồi quái vật tấn công bạn")
	}
	return errMirageNoRival
}

func (h *Handler) registerMirage(dispatcher *rtmp.RPCDispatcher) {
	dispatcher.Register("canEnterTreasureHunt", func(ctx *rtmp.RPCContext, _ []interface{}) (interface{}, error) {
		if h.mirage == nil {
			return nil, pkgerrors.ErrSystemError
		}
		return nil, h.EnterMirage(ctx, 1)
	})
}
