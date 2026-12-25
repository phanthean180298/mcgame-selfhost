// Energy and action points of the manor are full again on a new day, as the client says: they renew
// every day and grow with the character level. The day is the one of the last save, so no extra
// column is needed: any save today has already been filled up.
package farm

import (
	"time"

	"mcgame-server/internal/gamedata/models"
)

func (p *MagicEstateProfile) refillDaily(now time.Time) {
	if p.SavedAt.IsZero() || gameDay(p.SavedAt) >= gameDay(now) {
		return
	}
	p.Actpoint = p.MaxActpoint
	p.MovePnt = p.MaxMovePnt
	p.SavedAt = now
}

func gameDay(at time.Time) string {
	return at.In(models.GameTimezone).Format(time.DateOnly)
}
