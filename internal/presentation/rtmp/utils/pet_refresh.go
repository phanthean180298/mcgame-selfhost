// Sends a pet's new stats. The client shows the stats it last got, so every change of them needs this.
package utils

import (
	"context"

	domainpet "mcgame-server/internal/domain/pet"
	"mcgame-server/internal/infrastructure/rtmp"
)

type BattlePetFinder interface {
	GetActivePetForRecovery(ctx context.Context, charID int64) (*domainpet.Pet, error)
}

func SendPetProperty(ctx *rtmp.RPCContext, p *domainpet.Pet) {
	if ctx == nil || ctx.Connection == nil || p == nil {
		return
	}
	if data, ok := p.ToDTO()["data"].(map[string]interface{}); ok {
		_ = ctx.Connection.SendCallback("onRefreshPetProp", map[string]interface{}{"id": p.ID, "s": data["property"]})
	}
}

func RefreshBattlePet(ctx *rtmp.RPCContext, pets BattlePetFinder, charID int64) {
	if pets == nil {
		return
	}
	if p, err := pets.GetActivePetForRecovery(ctx.Context, charID); err == nil {
		SendPetProperty(ctx, p)
	}
}
