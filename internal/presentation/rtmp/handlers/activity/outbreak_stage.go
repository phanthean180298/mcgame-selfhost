// What players on the raided maps see, and the clock of the raid.
package activity

import (
	"context"
	"slices"
	"strconv"
	"sync"

	"mcgame-server/internal/application/mirage"
	"mcgame-server/internal/application/outbreak"
	"mcgame-server/internal/domain/eventplan"
	"mcgame-server/internal/infrastructure/rtmp"
)

type raidStage struct {
	*Handler
	raid *outbreak.Raid
}

type raidViewers struct {
	mu  sync.Mutex
	ids map[int64]bool
}

func (v *raidViewers) add(id int64) {
	v.mu.Lock()
	defer v.mu.Unlock()
	if v.ids == nil {
		v.ids = map[int64]bool{}
	}
	v.ids[id] = true
}

func (v *raidViewers) online(connected func(string) bool) []int64 {
	v.mu.Lock()
	defer v.mu.Unlock()
	ids := make([]int64, 0, len(v.ids))
	for id := range v.ids {
		if !connected(strconv.FormatInt(id, 10)) {
			delete(v.ids, id)
			continue
		}
		ids = append(ids, id)
	}
	return ids
}

func (h *Handler) StartRaid(ctx context.Context, raid *outbreak.Raid) {
	h.addRaid(raid, raidRule{})
	go raid.Run(ctx, raidStage{h, raid})
}

func (h *Handler) tellRaid(raid *outbreak.Raid, mapID int, method string, payload interface{}) {
	viewers := h.raidViewers.online(func(id string) bool { return h.rtmpServer.GetConnectionByCharacterID(id) != nil })
	if sees := h.raidRules[raid].sees; sees != nil {
		viewers = slices.DeleteFunc(viewers, func(id int64) bool { return !sees(id) })
	}
	h.tellOnMap(viewers, mapID, method, payload)
}

func (h *Handler) raidView(monster outbreak.Monster) map[string]interface{} {
	return h.mirageView(mirage.Thing{ID: monster.ID, NPC: monster.NPC, X: monster.X, Y: monster.Y})
}

func (h *Handler) showRaid(connection *rtmp.Connection, characterID int64, mapID int) {
	if len(h.raids) == 0 || connection == nil {
		return
	}
	h.raidViewers.add(characterID)
	for _, raid := range h.raids {
		if sees := h.raidRules[raid].sees; sees != nil && len(raid.On(mapID)) > 0 && !sees(characterID) {
			continue
		}
		for _, monster := range raid.On(mapID) {
			if view := h.raidView(monster); view != nil {
				_ = connection.SendCallback("onNpcOn", view)
			}
		}
	}
}

type quietStage struct{ raidStage }

func (quietStage) Opened() {}

func (h *Handler) StartHorde(ctx context.Context, horde *outbreak.Raid, wins *outbreak.HordeWins) {
	h.hordeWins = wins
	h.addRaid(horde, raidRule{won: func(roster []int64, monster outbreak.Monster) { h.payHorde(monster.NPC, roster) }})
	go horde.Run(ctx, quietStage{raidStage{h, horde}})
}

func (s raidStage) Opened() {
	s.rtmpServer.BroadcastToAll("onSystemMidMsg", eventplan.Fill(eventplan.Pirates, "Bảo Vệ Vô Ưu đã bắt đầu: hải tặc đang quấy phá, {open}-{close} hãy đến tiêu diệt chúng!"))
}

func (s raidStage) Appear(monsters []outbreak.Monster) {
	for _, monster := range monsters {
		if view := s.raidView(monster); view != nil {
			s.tellRaid(s.raid, monster.MapID, "onNpcOn", view)
		}
	}
}

func (s raidStage) Leave(monsters []outbreak.Monster) {
	for _, monster := range monsters {
		s.tellRaid(s.raid, monster.MapID, "onNpcOff", monster.ID)
	}
}
