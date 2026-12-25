// Open-sourced by BaoLT

// Counts the highest defence, magic defence and speed a character was shown with, for the achievements.
package item

import "mcgame-server/internal/infrastructure/rtmp"

var bestStats = map[string]string{"finalDefence": "best.defence", "finalMDefence": "best.magic_defence", "finalSpeed": "best.speed"}

func countBestStats(ctx *rtmp.RPCContext, props map[string]interface{}) {
	for shown, kind := range bestStats {
		switch value := props[shown].(type) {
		case int:
			ctx.Count(kind, 0, int64(value))
		case float64:
			ctx.Count(kind, 0, int64(value))
		}
	}
}
