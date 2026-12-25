// Tells the client that a pet became locked, with the reason, so the lock shows at once.
package utils

import "mcgame-server/internal/infrastructure/rtmp"

const notePetLocked = "Pet đã bị khóa vì đã dùng đồ khóa hoặc Kim Phiếu."

func SendPetLocked(ctx *rtmp.RPCContext, petID int64, lockedNow bool) {
	if !lockedNow || ctx == nil || ctx.Connection == nil {
		return
	}
	_ = ctx.Connection.SendCallback("onUpdatePet", float64(petID), "binded", float64(1))
	_ = ctx.Connection.SendCallback("onSystemSay", notePetLocked)
}
