// What a guest of "Chu Ma Điện" sees, the clock of the hall, and the one door for clicks on event monsters.
package activity

import (
	"context"
	"strconv"

	"mcgame-server/internal/application/demonhall"
	"mcgame-server/internal/application/mirage"
	"mcgame-server/internal/application/treasurearena"
	"mcgame-server/internal/domain/eventplan"
	"mcgame-server/internal/infrastructure/rtmp"

	"go.uber.org/zap"
)

type hallStage struct{ *Handler }

func (h *Handler) StartDemonHall(ctx context.Context, event *demonhall.Event) {
	h.demonHall = event
	go event.Run(ctx, hallStage{h})
}

func (h *Handler) ClickEventMonster(ctx *rtmp.RPCContext, characterID int64, id int) (bool, error) {
	if handled, err := h.meetHallMonster(ctx, id, false); handled || err != nil {
		return true, err
	}
	if handled, err := h.meetDungeonThing(ctx, id, false); handled || err != nil {
		return true, err
	}
	if handled, err := h.meetPirate(ctx, id, false); handled || err != nil {
		return true, err
	}
	if h.treasureArena != nil && treasurearena.IsChest(id) {
		return true, h.openTreasureChest(ctx, id)
	}
	return h.ClickMirage(ctx, characterID, id)
}

func (h *Handler) HitEventMonster(ctx *rtmp.RPCContext, id int) (bool, error) {
	if handled, err := h.meetHallMonster(ctx, id, true); handled || err != nil {
		return true, err
	}
	if handled, err := h.meetDungeonThing(ctx, id, true); handled || err != nil {
		return true, err
	}
	if handled, err := h.meetPirate(ctx, id, true); handled || err != nil {
		return true, err
	}
	return h.HitMirage(ctx, id)
}

func (h *Handler) hallView(monster demonhall.Monster) map[string]interface{} {
	return h.mirageView(mirage.Thing{ID: monster.ID, NPC: monster.NPC, X: monster.X, Y: monster.Y})
}

func (h *Handler) showDemonHall(connection *rtmp.Connection, characterID int64, mapID int) {
	if h.demonHall == nil || connection == nil || mapID != demonhall.MapID {
		return
	}
	if !h.demonHall.MayStay(characterID) {
		ctx := &rtmp.RPCContext{Context: context.Background(), Connection: connection, CharacterID: strconv.FormatInt(characterID, 10)}
		if err := h.goToEvent(ctx, characterID, homeMap); err != nil {
			h.logger.Warn("player left in the demon hall", zap.Int64("character_id", characterID), zap.Error(err))
		}
		return
	}
	for _, monster := range h.demonHall.Monsters() {
		if view := h.hallView(monster); view != nil {
			_ = connection.SendCallback("onNpcOn", view)
		}
	}
}

func (s hallStage) Phase(phase demonhall.Phase) {
	if phase == demonhall.Entry {
		s.rtmpServer.BroadcastToAll("onSystemMidMsg", eventplan.Fill(eventplan.DemonHall, "Chu Ma Điện đã mở, {open}-{+5} hãy gặp Sứ Giả Ma Điện để vào"))
	}
}

func (s hallStage) Appear(monsters []demonhall.Monster) {
	guests := s.demonHall.Guests()
	for _, monster := range monsters {
		if view := s.hallView(monster); view != nil {
			s.tellOnMap(guests, demonhall.MapID, "onNpcOn", view)
		}
	}
}

func (s hallStage) SendHome() {
	for _, id := range s.demonHall.Guests() {
		ctx := s.callerOf(id)
		if ctx == nil {
			continue
		}
		if err := s.leaveEventMap(ctx, demonhall.MapID); err != nil {
			s.logger.Warn("player not brought home from the demon hall", zap.Int64("character_id", id), zap.Error(err))
		}
	}
}
