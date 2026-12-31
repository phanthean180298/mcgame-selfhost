// Tấn Tiệp Thủ Hộ of the hunter works only on the pet that fights for its caster. The table says so for
// level 1 (target 3), but gives levels 2 and 3 to 8 and 10 members of the team; the owner wants the own
// pet for all of them (31 December 2026). What the states do is as in the table. The client reads this list
// too: client-web/tools/pack/ownPet.ts.
package combat

import "mcgame-server/internal/gamedata/models"

var ownPetCodes = map[string]bool{
	"SKILL467201": true,
}

func onlyOwnPet(tpl *models.SkillTemplate) bool {
	return ownPetCodes[tpl.CodeName]
}
