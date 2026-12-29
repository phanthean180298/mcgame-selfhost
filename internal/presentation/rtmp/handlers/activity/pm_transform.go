// The daily shape of VIP: the figure of a creature until midnight. Showing it, its icon among the buffs and its end are
// in handlers/buff/shape.go.
package activity

import (
	"sort"
	"time"

	"mcgame-server/internal/gamedata/models"
)

const pmTransformReason = "đặc quyền VIP \"Mỗi ngày biến hình 1 lần\""

func pmTransformExpiryAt(now time.Time) time.Time {
	base := now
	if base.IsZero() {
		base = time.Now()
	}
	next := time.Date(base.Year(), base.Month(), base.Day()+1, 0, 0, 0, 0, base.Location())
	return next
}

func pmTransformResCodeFromCreatures(manager interface {
	GetAllCreatures() []*models.CreatureTemplate
}, characterID int64, now time.Time) (int64, bool) {
	if manager == nil {
		return 0, false
	}
	creatures := manager.GetAllCreatures()
	if len(creatures) == 0 {
		return 0, false
	}

	resCodes := make([]int64, 0, len(creatures))
	seen := make(map[int64]struct{}, len(creatures))
	for _, tpl := range creatures {
		if tpl == nil || tpl.ID <= 0 || tpl.ResCode <= 0 {
			continue
		}
		if int(tpl.ShowAble) != 1 {
			continue
		}
		resCode := int64(tpl.ResCode)
		if _, exists := seen[resCode]; exists {
			continue
		}
		seen[resCode] = struct{}{}
		resCodes = append(resCodes, resCode)
	}

	if len(resCodes) == 0 {
		return 0, false
	}
	sort.Slice(resCodes, func(i, j int) bool {
		return resCodes[i] < resCodes[j]
	})

	daySeed := now.Year()*1000 + now.YearDay() + int(characterID)
	return resCodes[daySeed%len(resCodes)], true
}
