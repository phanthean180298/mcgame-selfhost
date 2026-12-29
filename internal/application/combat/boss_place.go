// The boss of a troop stands in the middle of its side. The first of a list gets the middle place, and some lists of the
// original data name the boss last or in between. Mark 1 is the boss and 2 its helpers; with several bosses the first
// of those with the most life leads. The others keep their order.
package combat

const bossMark = 1

func leaderFirst(troop []NPCTemplateData) []NPCTemplateData {
	leader := -1
	for index, member := range troop {
		if member.BossFlag == bossMark && (leader < 0 || member.Life > troop[leader].Life) {
			leader = index
		}
	}
	if leader <= 0 {
		return troop
	}
	ordered := make([]NPCTemplateData, 0, len(troop))
	ordered = append(ordered, troop[leader])
	ordered = append(ordered, troop[:leader]...)
	return append(ordered, troop[leader+1:]...)
}
