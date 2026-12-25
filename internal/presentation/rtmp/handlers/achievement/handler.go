// Open-sourced by BaoLT

// Achievement handlers expose Flash-compatible reward claim RPCs.
package achievement

import (
	"context"

	appachievement "mcgame-server/internal/application/achievement"
	appchar "mcgame-server/internal/application/character"
	appitem "mcgame-server/internal/application/item"
	apptitle "mcgame-server/internal/application/title"
	"mcgame-server/internal/gamedata"
	"mcgame-server/internal/infrastructure/rtmp"

	"go.uber.org/zap"
)

type Handler struct {
	achievementService *appachievement.Service
	titleService       *apptitle.Service
	itemService        *appitem.Service
	charService        *appchar.Service
	medals             medalBag
	gameDataManager    *gamedata.Manager
	logger             *zap.Logger
}

type medalBag interface {
	HasRoom(ctx context.Context, charID int64, tid int) (bool, error)
	AddMedalToBag(ctx context.Context, charID int64, tid, count int) (int, int, error)
}

func NewHandler(achievementService *appachievement.Service, titleService *apptitle.Service, gameDataManager *gamedata.Manager, logger *zap.Logger) *Handler {
	return &Handler{
		achievementService: achievementService,
		titleService:       titleService,
		gameDataManager:    gameDataManager,
		logger:             logger,
	}
}

func (h *Handler) SetItemService(svc *appitem.Service) {
	h.itemService = svc
}

func (h *Handler) SetMedals(medals medalBag) {
	h.medals = medals
}

func (h *Handler) SetCharacterService(svc *appchar.Service) {
	h.charService = svc
}

func (h *Handler) RegisterHandlers(dispatcher *rtmp.RPCDispatcher) {
	dispatcher.Register("getAchieveAward", h.GetAchieveAward)
}
