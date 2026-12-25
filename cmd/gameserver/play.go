// Wires the browser gateway. It stays off unless play_http.enabled is set.
package main

import (
	"sort"
	"strconv"

	"go.uber.org/zap"

	appscene "mcgame-server/internal/application/scene"
	"mcgame-server/internal/gamedata"
	"mcgame-server/internal/gamedata/models"
	"mcgame-server/internal/infrastructure/config"
	"mcgame-server/internal/infrastructure/rtmp"
	"mcgame-server/internal/presentation/play"
)

type playMaps struct {
	data *gamedata.Manager
}

func newBrowserGateway(cfg *config.Config, server *rtmp.Server, dispatcher *rtmp.RPCDispatcher, data *gamedata.Manager, players play.Players, log *zap.Logger) *play.Server {
	if !cfg.PlayHTTP.Enabled {
		return nil
	}
	return play.NewServer(cfg.PlayHTTP, cfg.Gateway.LineID, server, dispatcher, playMaps{data: data}, players, log)
}

func (m playMaps) Info(mapID int) play.MapInfo {
	info := play.MapInfo{ID: mapID, Gates: []play.Gate{}}
	if area := m.data.GetMap(mapID); area != nil {
		info.Width, info.Height = int(area.Width), int(area.Height)
	}
	for _, gate := range m.data.GatesOnMap(mapID) {
		toMapID := m.leadsTo(gate)
		if toMapID <= 0 {
			continue
		}
		info.Gates = append(info.Gates, play.Gate{ID: strconv.FormatInt(gate.ID, 10), X: int(gate.PosX), Y: int(gate.PosY), ToMapID: toMapID})
	}
	sort.Slice(info.Gates, func(i, j int) bool { return info.Gates[i].ID < info.Gates[j].ID })
	return info
}

func (m playMaps) leadsTo(gate *models.SceneitemInstanceTemplate) int {
	if partner := m.data.GetSceneItemInstance(int(gate.From)); partner != nil {
		return int(partner.PosMapID)
	}
	landing, _ := appscene.LandingWithoutPartner(int(gate.ID))
	return landing.MapID
}
