// The cross-server activities are closed for now. Their icons stay hidden even when the activity table or the
// dashboard enables them. Set CrossServerOpen to true to let the table decide again.
// Ids from the client's GamePredef: 31 cross-server PK, 32 its team form, 34 cross-server contention, 77 the event
// form of the pet arena.
package activity

import domainactivity "mcgame-server/internal/domain/activity"

const CrossServerOpen = false

var crossServerActivities = map[int]bool{31: true, 32: true, 34: true, 77: true}

func hideCrossServer(config *domainactivity.ActivityConfig) *domainactivity.ActivityConfig {
	if CrossServerOpen || config == nil || !crossServerActivities[config.ID] {
		return config
	}
	hidden := *config
	hidden.Enable = false
	return &hidden
}
