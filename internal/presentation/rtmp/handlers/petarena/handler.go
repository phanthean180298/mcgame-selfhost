// Open-sourced by BaoLT

package petarena

import (
	"context"

	appactivity "mcgame-server/internal/application/activity"
	apppetarena "mcgame-server/internal/application/petarena"
	"mcgame-server/internal/infrastructure/rtmp"

	"go.uber.org/zap"
)

type Handler struct {
	arenaService *apppetarena.Service
	logger       *zap.Logger
	diary        Diary
	inFight      func(battleID string) bool
	suffix       string
	pointName    string
	entryNote    string
}

type Diary interface {
	Record(ctx context.Context, charID int64, task int)
}

func (h *Handler) SetDiary(diary Diary) {
	h.diary = diary
}

func NewHandler(arenaService *apppetarena.Service, logger *zap.Logger) *Handler {
	return &Handler{arenaService: arenaService, logger: logger, pointName: "điểm đấu pet", entryNote: "Báo danh thành công"}
}

func (h *Handler) RegisterHandlers(dispatcher *rtmp.RPCDispatcher) {
	if appactivity.CrossServerOpen {
		dispatcher.Register("getPetArenaActivityInfo", h.GetPetArenaActivityInfo)
		dispatcher.Register("getPetArenaDataActivity", h.GetPetArenaDataActivity)
		dispatcher.Register("petArenaFightActivity", h.PetArenaFightActivity)
	}
	dispatcher.Register("getPetArenaData", h.GetPetArenaData)
	dispatcher.Register("getPetArenaRank", h.GetPetArenaRank)
	dispatcher.Register("getPetRankAward", h.GetPetRankAward)
	dispatcher.Register("getPetArenaSysMsg", h.GetPetArenaSysMsg)
	dispatcher.Register("getPetArenaConf", h.GetPetArenaConf)
	dispatcher.Register("getPetConf", h.GetPetConf)
	dispatcher.Register("petFightConf", h.PetFightConf)
	dispatcher.Register("petArenaFight", h.PetArenaFight)
	dispatcher.Register("petArenaTicket", h.PetArenaTicket)
	dispatcher.Register("petFightResult", h.PetFightResult)
	dispatcher.Register("addPetFightNum", h.AddPetFightNum)
	dispatcher.Register("clearArenaCD", h.ClearArenaCD)
	dispatcher.Register("replayPetFight", h.ReplayPetFight)
	dispatcher.Register("replayPetPVEFight", h.ReplayPetPVEFight)
	dispatcher.Register("getLastPetArenaRank", h.GetLastPetArenaRank)
}
