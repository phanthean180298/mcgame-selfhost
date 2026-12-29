// The one skill of a sub magic weapon. The template names a pool of TBL_PLAN ("7-11" to "7-25") and every skill in it
// has the same chance. It is drawn when the weapon is made, and at the first wearing for weapons made without one.
package item

import (
	"math/rand"
	"strings"

	"mcgame-server/internal/domain/item"
	domainmw "mcgame-server/internal/domain/magicweapon"
	"mcgame-server/internal/gamedata/models"
)

const (
	subSkillPlace    = 1
	weaponSkillPlans = 7
)

func (s *Service) drawSubSkill(it *item.Item, tpl *models.EquiptTemplateTemplate) bool {
	if s.gameDataRec == nil || it == nil || !domainmw.IsSubTemplate(tpl) || domainmw.TSlotValue(it, subSkillPlace) > 0 {
		return false
	}
	pool := make([]int, 0)
	for _, row := range s.gameDataRec.PlansOf(strings.TrimSpace(tpl.ArtifactSkill)) {
		if int(row.T) == weaponSkillPlans && row.Ii > 0 {
			pool = append(pool, int(row.Ii))
		}
	}
	if len(pool) == 0 {
		return false
	}
	domainmw.SetTSlot(it, subSkillPlace, pool[rand.Intn(len(pool))])
	return true
}
