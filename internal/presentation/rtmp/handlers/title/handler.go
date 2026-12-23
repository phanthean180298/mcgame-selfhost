// Open-sourced by BaoLT

// Title handler core: dependency wiring and registration.
package title

import (
	"sync"

	apptitle "mcgame-server/internal/application/title"
	"mcgame-server/internal/infrastructure/rtmp"

	"go.uber.org/zap"
)

type Handler struct {
	titleService *apptitle.Service
	characters   CharacterStore
	customMu     sync.Mutex
	sceneManager *rtmp.SceneManager
	logger       *zap.Logger
}

func NewHandler(titleService *apptitle.Service, characters CharacterStore, sceneManager *rtmp.SceneManager, logger *zap.Logger) *Handler {
	return &Handler{
		titleService: titleService,
		characters:   characters,
		sceneManager: sceneManager,
		logger:       logger,
	}
}

func (h *Handler) RegisterHandlers(dispatcher *rtmp.RPCDispatcher) {
	dispatcher.Register("gtl", h.GetTitleList)
	dispatcher.Register("setTitle", h.SetTitle)
	dispatcher.Register("setCustomTitle", h.setCustomTitle)
	dispatcher.Register("setActTitle", h.SetActTitle)
	dispatcher.Register("delActiveTitle", h.DelActiveTitle)
}
