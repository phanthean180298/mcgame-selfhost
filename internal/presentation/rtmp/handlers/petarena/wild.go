// The calls of the second arena, for ordinary pets only. They are the calls of the pet arena with "Wild" behind their
// names, and so are its answers, so the two windows never take the news of each other. Films are read by the call of
// the pet arena, since the number of a fight is enough to find one.
package petarena

import (
	apppetarena "mcgame-server/internal/application/petarena"
	"mcgame-server/internal/domain/character"
	"mcgame-server/internal/infrastructure/rtmp"

	"go.uber.org/zap"
)

const wildSuffix = "Wild"

func NewWildHandler(arenaService *apppetarena.Service, logger *zap.Logger) *Handler {
	return &Handler{
		arenaService: arenaService, logger: logger, suffix: wildSuffix,
		pointName: "điểm Hoang Thú", entryNote: "Báo danh " + apppetarena.WildName + " thành công",
	}
}

func (h *Handler) name(call string) string {
	return call + h.suffix
}

func (h *Handler) pointKey() string {
	descriptor, _ := character.GameCurrencyDescriptor(h.arenaService.Currency())
	return descriptor.ClientKey
}

func (h *Handler) RegisterWildHandlers(dispatcher *rtmp.RPCDispatcher) {
	dispatcher.Register(h.name("getPetArenaData"), h.GetPetArenaData)
	dispatcher.Register(h.name("getPetArenaRank"), h.GetPetArenaRank)
	dispatcher.Register(h.name("getPetRankAward"), h.GetPetRankAward)
	dispatcher.Register(h.name("getPetArenaConf"), h.GetPetArenaConf)
	dispatcher.Register(h.name("petArenaFight"), h.PetArenaFight)
	dispatcher.Register(h.name("petArenaTicket"), h.PetArenaTicket)
	dispatcher.Register(h.name("addPetFightNum"), h.AddPetFightNum)
	dispatcher.Register(h.name("clearArenaCD"), h.ClearArenaCD)
	dispatcher.Register(h.name("getLastPetArenaRank"), h.GetLastPetArenaRank)
}
