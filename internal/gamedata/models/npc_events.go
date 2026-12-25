// Hours of the characters whose `at` field names an event of the activity table: the fields before the name allow the
// whole day, and the event itself sets when they stand on the map. The arena guard comes with the sign-up, ten minutes
// before the start.
package models

import (
	"strings"

	"mcgame-server/internal/domain/eventplan"
)

const npcEventField = 4

var npcEvents = map[string]string{"MushroomFruit": eventplan.Mushrooms, "dongxuanfight1": eventplan.Arena}

func (t *NpcTemplate) EventName() string {
	parts := strings.Split(t.At, "|")
	if len(parts) <= npcEventField {
		return ""
	}
	name := parts[npcEventField]
	if _, known := npcEvents[name]; !known {
		return ""
	}
	return name
}
