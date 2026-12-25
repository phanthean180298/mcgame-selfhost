// Cards that turn the player into something else for a while. How long is in the text of each card. The table does not
// name the figure, so each was found in the original pictures: by the monster, NPC or costume of the same name, or by
// looking at figures that no table uses (lollipop, tablet). Left out because the original gives too little: 3329 (no
// orange among the pictures), 3542 to 3545 (their stats are not stated) and 3553 (it works on somebody else).
package item

import (
	"time"

	"mcgame-server/internal/gamedata/models"
)

const (
	ShapeRestoreCard = 1402

	day = 24 * time.Hour
)

type ShapeCard struct {
	Length time.Duration
	Male   []int64
	Female []int64
	AnyPet bool
}

func sameShape(length time.Duration, figures ...int64) ShapeCard {
	return ShapeCard{Length: length, Male: figures, Female: figures}
}

func shapeBySex(length time.Duration, male, female int64) ShapeCard {
	return ShapeCard{Length: length, Male: []int64{male}, Female: []int64{female}}
}

const (
	figureZombie    = 2060100000027
	figureChest     = 2060090000071
	figureLollipop  = 2060100001000
	figurePhoneHe   = 2060100200048
	figurePhoneShe  = 2060100200049
	figureTabletHe  = 2060100200046
	figureTabletShe = 2060100200047
	figurePumpkin   = 2060100001127
	figureScarecrow = 2060090100116
)

var shapeCards = map[int]ShapeCard{
	306:  sameShape(time.Hour, 2060100001110),
	1403: sameShape(time.Hour, figureZombie),
	1524: sameShape(time.Hour, figureZombie),
	2545: sameShape(3*day, figureZombie),
	2546: sameShape(7*day, figureZombie),
	1404: sameShape(time.Hour, figureChest),
	1525: sameShape(time.Hour, figureChest),
	2547: sameShape(3*day, figureChest),
	2548: sameShape(7*day, figureChest),
	1705: sameShape(time.Hour, 2060090200039),
	2316: sameShape(time.Hour, figureLollipop),
	2549: sameShape(3*day, figureLollipop),
	2550: sameShape(7*day, figureLollipop),
	2343: shapeBySex(time.Hour, figurePhoneHe, figurePhoneShe),
	2555: shapeBySex(3*day, figurePhoneHe, figurePhoneShe),
	2556: shapeBySex(7*day, figurePhoneHe, figurePhoneShe),
	2344: shapeBySex(time.Hour, figureTabletHe, figureTabletShe),
	2551: shapeBySex(3*day, figureTabletHe, figureTabletShe),
	2552: shapeBySex(7*day, figureTabletHe, figureTabletShe),
	2339: shapeBySex(15*day, 2060100200042, 2060100200043),
	2355: shapeBySex(30*day, 2060100200042, 2060100200043),
	2511: shapeBySex(3*day, 2060100200052, 2060100200057),
	2518: sameShape(time.Hour,
		2050070000001, 2050070000002, 2050070000003, 2050070000004, 2050070000005, 2050070000006,
		2050080000001, 2050080000002, 2050080000003, 2050080000004, 2050080000005, 2050080000006),
	2521: {Length: time.Hour, AnyPet: true},
	2534: sameShape(time.Hour, figurePumpkin),
	2542: sameShape(time.Hour, 2060100001126),
	3301: sameShape(time.Hour, 2060100000002),
	3957: sameShape(halfHour, 2060100001128),
	3958: sameShape(halfHour, 2060100100022),
	3959: sameShape(halfHour, 2060100200121),
	3960: sameShape(halfHour, 2060100001136),
	3991: sameShape(time.Hour, figurePumpkin, figureScarecrow),
	4148: sameShape(time.Hour, 2060100200062),
}

func ShapeCardOf(templateID int) (ShapeCard, bool) {
	card, ok := shapeCards[templateID]
	return card, ok
}

func (c ShapeCard) Figure(gender int, creatures []*models.CreatureTemplate, pick func(count int) int) (int64, bool) {
	figures := c.Male
	if gender == 1 {
		figures = c.Female
	}
	if c.AnyPet {
		figures = petFigures(creatures)
	}
	if len(figures) == 0 {
		return 0, false
	}
	return figures[pick(len(figures))], true
}

func petFigures(creatures []*models.CreatureTemplate) []int64 {
	seen := make(map[int64]bool, len(creatures))
	figures := make([]int64, 0, len(creatures))
	for _, creature := range creatures {
		if creature == nil || int(creature.ShowAble) != 1 || creature.ResCode <= 0 || seen[int64(creature.ResCode)] {
			continue
		}
		seen[int64(creature.ResCode)] = true
		figures = append(figures, int64(creature.ResCode))
	}
	return figures
}
