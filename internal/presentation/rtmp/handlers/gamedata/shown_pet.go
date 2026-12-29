// A pet that somebody named in the chat. Its owner's client already has the finished numbers, everybody
// else asks for the row of TBL_PET, and the bare row lacks what gear, souls and feathers add.
package gamedata

import (
	"strconv"

	"mcgame-server/internal/infrastructure/rtmp"

	"go.uber.org/zap"
)

const petTable = 39

func (h *Handler) petOfAnother(ctx *rtmp.RPCContext, tableType, petID int) map[string]interface{} {
	if tableType != petTable || petID <= 0 || h.pets == nil {
		return nil
	}
	p, err := h.pets.ViewPet(ctx.Context, int64(petID))
	if err != nil {
		h.logger.Debug("pet of another could not be shown", zap.Int("pet_id", petID), zap.Error(err))
		return nil
	}
	if strconv.FormatInt(p.CharacterID, 10) == ctx.CharacterID {
		return nil
	}
	return map[string]interface{}{"type": tableType, "index": petID, "data": p.ToDTO()["data"]}
}
