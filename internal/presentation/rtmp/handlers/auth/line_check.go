// The client asks this before it opens the channel list. A true answer warns that the player will be moved to town.
// Changing the channel here keeps the player on the same map, so the warning never applies.
package auth

import "mcgame-server/internal/infrastructure/rtmp"

func (h *Handler) InInstanceMap(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	return false, nil
}
