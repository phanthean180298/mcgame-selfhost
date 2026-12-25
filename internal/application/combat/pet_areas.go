// Skills of divine beasts that name several targets, in the text and in target_num, while the
// table leaves their area out (-1). Without an area only one target would be hit. Skills of
// monsters with the same gap are not listed: some of their texts speak of one target.
package combat

import (
	"mcgame-server/internal/domain/combat"
	"mcgame-server/internal/gamedata/models"
)

var manyTargetCodes = map[string]bool{
	"SKILL536607":  true,
	"SKILL1000715": true,
	"SKILL702023":  true,
	"SKILL702024":  true,
	"SKILL702025":  true,
	"SKILL702026":  true,
	"SKILL702031":  true,
	"SKILL702040":  true,
	"SKILL702041":  true,
	"SKILL702042":  true,
	"SKILL702043":  true,
	"SKILL702048":  true,
}

func areaTypeOf(skill *models.SkillTemplate) combat.AreaType {
	area := mapAreaType(int(skill.AreaAttack))
	if area == combat.AreaNone && skill.TargetNum > 1 && manyTargetCodes[skill.CodeName] {
		return combat.AreaRandom
	}
	return area
}
