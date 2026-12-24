// Who stands in each palace of the star dungeon. The bosses and guards are the creatures the original
// data names after the palaces; how many guards stand beside a boss is not written anywhere, so one
// of each kind stands there. Gemini is two bosses, one immune to physical and one to magic damage.
package starinstance

type Palace struct {
	Bosses []int
	Guards []int
}

var palaces = map[int]Palace{
	1:  {Bosses: []int{458}, Guards: []int{1156, 1160}},
	2:  {Bosses: []int{455}, Guards: []int{1159, 1163}},
	3:  {Bosses: []int{460, 1161}},
	4:  {Bosses: []int{462}},
	5:  {Bosses: []int{461}},
	6:  {Bosses: []int{454}, Guards: []int{1158, 1162}},
	7:  {Bosses: []int{464}, Guards: []int{1154, 1165}},
	8:  {Bosses: []int{453}, Guards: []int{1153, 1166}},
	9:  {Bosses: []int{459}},
	10: {Bosses: []int{463}, Guards: []int{1155, 1167}},
	11: {Bosses: []int{456}, Guards: []int{1157, 1164}},
	12: {Bosses: []int{457}},
}

const (
	physicalImmuneTwin = 460
	magicImmuneTwin    = 1161
)

func IsImmune(creatureID int) (physical, magic bool) {
	return creatureID == physicalImmuneTwin, creatureID == magicImmuneTwin
}

func PalaceOf(sid int) (Palace, bool) {
	palace, ok := palaces[sid]
	return palace, ok
}
