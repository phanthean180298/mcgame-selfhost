// Open-sourced by BaoLT

// Tells a player what changed in the achievements. onUpdateAchieve(type, id, data): type 2 is a requirement with
// {done, progress}, type 1 a finished achievement with {done, achPnt}. The original names the call but its client code
// does not show the data, so the shape follows the lists of the login.
package achievement

import (
	"context"
	"strconv"
	"time"

	appachievement "mcgame-server/internal/application/achievement"
	"mcgame-server/internal/infrastructure/rtmp"
)

const (
	finishedUpdate    = 1
	requirementUpdate = 2
)

func (h *Handler) Watch(ctx context.Context, server *rtmp.Server) {
	online := func() []int64 {
		names := server.GetOnlineCharacterIDs()
		ids := make([]int64, 0, len(names))
		for _, name := range names {
			if id, err := strconv.ParseInt(name, 10, 64); err == nil {
				ids = append(ids, id)
			}
		}
		return ids
	}
	h.achievementService.Watch(ctx, online, func(charID int64, checked appachievement.Checked) {
		connection := server.GetConnectionByCharacterID(strconv.FormatInt(charID, 10))
		if connection == nil {
			return
		}
		for _, id := range checked.Changed {
			_ = connection.SendCallback("onUpdateAchieve", requirementUpdate, id, checked.Shown[id].DTO())
		}
		for _, id := range checked.Finished {
			_ = connection.SendCallback("onUpdateAchieve", finishedUpdate, id, map[string]interface{}{"done": time.Now().UnixMilli(), "achPnt": checked.Points})
		}
	})
}
