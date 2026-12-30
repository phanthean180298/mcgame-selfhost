// Health of the bosses of the dungeons walked by hand, by their NPC. The original data has none.
// Phan chose on 30 December 2026: the health of the handbook boss of the same level. level points at that row (2219 is the
// handbook boss of level 60). The boss (flag 1) takes its boss, strong helpers (flag 2) its helper. Ordinary monsters (flag 0),
// attack and defence stay as the rule for wild monsters gives them.
package combat

const handbookLevel60 = 2219

var dungeonBosses = map[int]int{
	684: handbookLevel60, 685: handbookLevel60, 686: handbookLevel60,
	687: handbookLevel60, 688: handbookLevel60, 689: handbookLevel60,
}

func dungeonMember(nid int, member NPCTemplateData) NPCTemplateData {
	row, ok := dungeonBosses[nid]
	if !ok {
		return member
	}
	switch member.BossFlag {
	case mapBossFlag:
		member.Life = handbookTroops[row].boss.life
	case handbookHelperRow:
		member.Life = handbookTroops[row].helper.life
	}
	return member
}
