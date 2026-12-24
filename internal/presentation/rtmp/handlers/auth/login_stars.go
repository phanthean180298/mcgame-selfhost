// The merged stat-feature state carries the stars as they are saved. The client needs them in its own form
// (finishDate -1 for a star at rest), so this runs after that merge and wins over it.
package auth

import appstar "mcgame-server/internal/application/star"

func applyStarsLogin(payload, cData map[string]interface{}, state appstar.StarsState) {
	if state == nil {
		return
	}
	payload["starsData"] = appstar.StateToWire(state)
	cData["starsData"] = appstar.StateToWire(state)
}
