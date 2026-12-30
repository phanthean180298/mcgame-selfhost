// The troops of the dungeons walked by hand, by the NPC that is fought. Everything here was approved by Phan on 30 December 2026.
// Health: a boss (flag 1) has the health of the handbook boss of the same level, a strong helper or a small boss (flag 2) that of
// its helper. row points at that handbook boss: 2218 is level 55, 2219 level 60, 2231 level 90, 2233 level 95, 2237 level 100,
// 2247 level 120. Ordinary monsters (flag 0), attack and defence stay as the rule for wild monsters gives them.
// Level: 0 keeps the level in the data. Lục Tiên Cảnh has none in the data, so its two troops take the level of their boss.
// Troop: four dungeons have no troop in the data. One leader and nine monsters of the same dungeon stand there. The names of
// the creatures say who follows whom; guards and small bosses lead ordinary monsters of the floors.
package combat

import "mcgame-server/internal/gamedata/models"

const (
	handbookLevel55  = 2218
	handbookLevel60  = 2219
	handbookLevel90  = 2231
	handbookLevel95  = 2233
	handbookLevel100 = 2237
	handbookLevel120 = 2247
	noOwnExp         = -1
)

type troopPart struct{ creature, flag, count int }

type dungeonTroop struct {
	row, level int
	parts      []troopPart
}

func led(row, level, leader, flag int, others ...troopPart) dungeonTroop {
	return dungeonTroop{row, level, append([]troopPart{{leader, flag, 1}}, others...)}
}

func illusion(leader, flag int, others ...troopPart) dungeonTroop {
	return led(handbookLevel55, 55, leader, flag, others...)
}

func flame(leader, flag int, others ...troopPart) dungeonTroop {
	return led(handbookLevel95, 95, leader, flag, others...)
}

func wolves(leader, flag int, others ...troopPart) dungeonTroop {
	return led(handbookLevel100, 100, leader, flag, others...)
}

func mosquito(leader, flag int, others ...troopPart) dungeonTroop {
	return led(handbookLevel120, 120, leader, flag, others...)
}

var (
	caveBeasts  = []troopPart{{713, 0, 2}, {714, 0, 2}, {715, 0, 2}, {716, 0, 2}, {717, 0, 1}}
	darkOnes    = []troopPart{{1010, 0, 3}, {1011, 0, 3}, {1012, 0, 3}}
	abyssBeasts = []troopPart{{954, 0, 3}, {955, 0, 3}, {956, 0, 3}}
	totemGuards = troopPart{712, 0, 9}
	soldiers    = troopPart{1192, 0, 9}
)

var dungeonBosses = map[int]dungeonTroop{
	684: {row: handbookLevel60}, 685: {row: handbookLevel60}, 686: {row: handbookLevel60},
	687: {row: handbookLevel60}, 688: {row: handbookLevel60}, 689: {row: handbookLevel60},
	967: {row: handbookLevel90, level: 90}, 984: {row: handbookLevel95, level: 95},

	1619: illusion(1005, mapBossFlag, troopPart{1009, 0, 9}),
	1621: illusion(1008, strongMonsterFlag, darkOnes...),
	1622: illusion(1008, strongMonsterFlag, darkOnes...),
	1624: illusion(1006, mapBossFlag, troopPart{1007, 0, 9}),

	1566: flame(959, mapBossFlag, troopPart{960, 0, 9}),
	1569: flame(962, strongMonsterFlag, abyssBeasts...),
	1578: flame(958, mapBossFlag, troopPart{965, 0, 9}),
	1581: flame(957, mapBossFlag, troopPart{964, 0, 9}),

	1052: wolves(667, strongMonsterFlag, caveBeasts...), 1053: wolves(668, strongMonsterFlag, caveBeasts...),
	1054: wolves(669, strongMonsterFlag, caveBeasts...), 1055: wolves(670, strongMonsterFlag, caveBeasts...),
	1058: wolves(707, strongMonsterFlag, totemGuards), 1059: wolves(708, strongMonsterFlag, totemGuards),
	1060: wolves(709, strongMonsterFlag, totemGuards), 1061: wolves(710, strongMonsterFlag, totemGuards),
	1062: wolves(711, strongMonsterFlag, totemGuards),
	1063: wolves(682, mapBossFlag, troopPart{691, 0, 9}),
	1065: wolves(683, mapBossFlag, troopPart{692, 0, 9}), 1066: wolves(683, mapBossFlag, troopPart{692, 0, 9}),

	1732: mosquito(1185, strongMonsterFlag, soldiers), 1733: mosquito(1186, strongMonsterFlag, soldiers),
	1734: mosquito(1187, strongMonsterFlag, soldiers), 1735: mosquito(1188, strongMonsterFlag, soldiers),
	1736: mosquito(1189, mapBossFlag, soldiers), 1737: mosquito(1190, mapBossFlag, soldiers),
	1740: mosquito(1191, mapBossFlag, soldiers),
	1741: mosquito(1191, mapBossFlag, troopPart{1189, strongMonsterFlag, 1}, troopPart{1190, strongMonsterFlag, 1}, troopPart{1192, 0, 7}),
}

func dungeonRows(nid int, rows []*models.NpcCreatureTemplate) []*models.NpcCreatureTemplate {
	troop, ok := dungeonBosses[nid]
	if !ok || troop.level == 0 {
		return rows
	}
	placed := make([]*models.NpcCreatureTemplate, 0, len(rows))
	for _, row := range rows {
		levelled := *row
		levelled.Level = float64(troop.level)
		placed = append(placed, &levelled)
	}
	for _, part := range troop.parts {
		for range part.count {
			placed = append(placed, &models.NpcCreatureTemplate{
				Nid: float64(nid), Cid: float64(part.creature), Level: float64(troop.level), BossFlag: float64(part.flag), Exp: noOwnExp, ExpMulti: 1,
			})
		}
	}
	return placed
}

func dungeonMember(nid int, member NPCTemplateData) NPCTemplateData {
	troop, ok := dungeonBosses[nid]
	if !ok {
		return member
	}
	switch member.BossFlag {
	case mapBossFlag:
		member.Life = handbookTroops[troop.row].boss.life
	case handbookHelperRow:
		member.Life = handbookTroops[troop.row].helper.life
	}
	return member
}
