// "Ác Linh Hiện Thế": evil spirits that broke out of map 14 stand on map 42 on Saturday, 19:00-20:00, for players of
// level 50 or more (activity table of the client). The table names experience and materials as the prize but no amounts,
// so a win pays only what the fight itself gives. How many spirits stand there and who fights beside them are set here.
package outbreak

import (
	"time"

	"mcgame-server/internal/gamedata/models"
)

const (
	Spirit      = 2525
	SpiritMap   = 42
	SpiritLevel = 50

	spiritIDs   = 870000
	spiritCount = 12
)

func SpiritsAt(now time.Time) bool {
	now = now.In(models.GameTimezone)
	return now.Weekday() == time.Saturday && now.Hour() == startHour
}

func NewSpirits(spots func(mapID int) [][2]int) *Raid {
	return newRaid(Plan{
		Groups: []Group{{Spirit, SpiritMap, spiritCount}}, MinLevel: SpiritLevel, FirstID: spiritIDs, OpenAt: SpiritsAt,
	}, spots)
}
