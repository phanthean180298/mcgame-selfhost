// The figure and portrait a character shows in a battle.
// The client counts 0 as male and 1 as female (GamePredef.GENDER_MALE and
// GENDER_FEMALE), the same way the map message does.
package combat

import "mcgame-server/internal/gamedata/models"

const femaleGender = 1

func classFigure(class *models.ClassTemplate, gender int) (resCode, iconCode int) {
	if gender == femaleGender {
		return int(class.ResCodeFemale), int(class.IconCodeFemale)
	}
	return int(class.ResCodeMale), int(class.IconCodeMale)
}
