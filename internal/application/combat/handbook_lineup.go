// Who stands in the fights with the high bosses of the handbook (STCC), and with how much health and MP.
// Source: read in the fights of a server of reference with the character of Phan, 29 December 2026; Phan told us to follow
// these readings. They take the place of the rows of the data (one boss and four helpers, often copies of the boss) and of the
// health measured before. The four gods (2265 to 2268) are not listed: Phan keeps ours for them.
// Attack, and the 1.5 times damage from Ma Chiến up, still come from handbook_boss.go: a helper hits like the helpers that stood
// there before. The health here is final and is not multiplied.
// Not read: health of Kiếm Thánh (1927) and Thánh Đạo Sư (1929), given that of Ma Thánh until it is known. Ma Toái (2283) were
// counted as seven or eight, eight are used. Fernando (2013) has the health of Mehdi by the word of Phan. The last digit of
// Solomon may be 8.
// The data has numbered copies of some helpers (2014 to 2024) that differ only in the name, so the first one is used for all.
// The experience of the whole troop stays what the rows of the data gave together.
package combat

import "mcgame-server/internal/gamedata/models"

const usualMana = 100000

type lineupRow struct {
	creature, count, life, mana int
}

type handbookLineup struct {
	level   int
	boss    lineupRow
	helpers []lineupRow
}

var handbookLineups = map[int]handbookLineup{
	2262: {95, lineupRow{1882, 1, 467038, usualMana}, []lineupRow{{1885, 9, 120428, usualMana}}},
	2263: {95, lineupRow{1883, 1, 467038, usualMana}, []lineupRow{{1886, 9, 129030, usualMana}}},
	2264: {110, lineupRow{1884, 1, 821201, usualMana}, []lineupRow{{1887, 9, 177346, usualMana}}},
	2269: {115, lineupRow{1915, 1, 989336, usualMana}, []lineupRow{
		{1916, 1, 268717, usualMana}, {1917, 1, 89572, usualMana}, {1918, 2, 223931, usualMana},
		{1919, 3, 88470, usualMana}, {1920, 2, 87372, usualMana},
	}},
	2270: {115, lineupRow{1921, 1, 1190595, usualMana}, []lineupRow{{1922, 4, 201460, usualMana}, {1923, 5, 206645, usualMana}}},
	2271: {90, lineupRow{1924, 1, 386400, usualMana}, []lineupRow{{1925, 9, 105664, usualMana}}},
	2272: {125, lineupRow{1926, 1, 1431133, usualMana}, []lineupRow{
		{1927, 3, 266037, usualMana}, {1928, 3, 266037, usualMana}, {1929, 3, 266037, usualMana},
	}},
	2273: {135, lineupRow{1930, 1, 2460375, usualMana}, []lineupRow{{1931, 9, 464276, usualMana}}},
	2274: {140, lineupRow{1932, 1, 5836069, usualMana}, []lineupRow{{1933, 9, 739626, usualMana}}},
	2275: {150, lineupRow{2012, 1, 50625000, 1000000}, []lineupRow{{2013, 1, 50625000, 1000000}}},
	2468: {160, lineupRow{2196, 1, 196608000, 16000000}, nil},
	2567: {160, lineupRow{2285, 1, 1343488000, 96000000}, []lineupRow{{2284, 1, 1343488000, 96000000}, {2283, 8, 190208234, 400000}}},
	2568: {160, lineupRow{2286, 1, 1507328000, 96000000}, []lineupRow{
		{2286, 1, 1507328000, 96000000}, {2289, 6, 634027447, 40000000}, {2288, 2, 634027447, 40000000},
	}},
}

func (l handbookLineup) size() int {
	size := l.boss.count
	for _, helper := range l.helpers {
		size += helper.count
	}
	return size
}

func troopRows(nid int, rows []*models.NpcCreatureTemplate) []*models.NpcCreatureTemplate {
	lineup, ok := handbookLineups[nid]
	if !ok || len(rows) == 0 {
		return rows
	}
	total := 0.0
	for _, row := range rows {
		total += row.Exp
	}
	placed := make([]*models.NpcCreatureTemplate, 0, lineup.size())
	place := func(from lineupRow, flag int) {
		for range from.count {
			row := *rows[0]
			row.Cid, row.BossFlag, row.Level = float64(from.creature), float64(flag), float64(lineup.level)
			row.Exp = total / float64(lineup.size())
			placed = append(placed, &row)
		}
	}
	place(lineup.boss, bossMark)
	for _, helper := range lineup.helpers {
		place(helper, handbookHelperRow)
	}
	return placed
}

func lineupMember(nid int, member NPCTemplateData) NPCTemplateData {
	lineup, ok := handbookLineups[nid]
	if !ok {
		return member
	}
	found := lineup.boss
	if member.BossFlag == handbookHelperRow {
		for _, helper := range lineup.helpers {
			if helper.creature == member.ID {
				found = helper
			}
		}
	}
	member.Life, member.MaxMP = found.life, found.mana
	return member
}
