// The dungeons whose people were placed by the lost programs of the original. Where a number comes from:
//   - Quỷ Hút Máu: every place is in the data (NPC 1732 to 1743).
//   - Trở Về Lang Huyệt: the two gates of floor 2 stand where the closing text of quest 3990 puts them, the totems beside the
//     seals of their element, the way back from the east side at the place its program names.
//   - Liệt Diễm Thâm Uyên: Mamun appears after nine Cuồng Ma Liệt Diễm, both from their programs.
//   - Lục Tiên Cảnh: everybody stands in the data.
//
// Chosen, because the data says nothing: the other places, 10 crystals, 20 soul flowers, 10 mushrooms, 10 goat wolves, and a
// messenger at each entrance who leads out. Abate stands on the side of floor 4 that can be reached, his own place cannot.
// Quest 3987 (sowing) and 3988 (chickens) count touched things.
// Left out: the guards and patrols of Liệt Diễm, its flying witches, the false wolf witches, Heo Rừng Vương and the paradise
// behind the mosquitoes. Their numbers or prizes are not in the data.
package dungeon

const (
	leaveNPC  = 1584
	leaveName = "Rời Phụ Bản"
	masterKey = 1996
)

func MasterKey() int { return masterKey }

func one(kind Kind, npc, mapID, x, y int, more Thing) []Thing {
	more.Kind, more.NPC, more.Map, more.X, more.Y = kind, npc, mapID, x, y
	return []Thing{more}
}

func fight(npc, mapID, x, y int) []Thing { return one(Fight, npc, mapID, x, y, Thing{}) }

func gate(npc, mapID, x, y, to, after int) []Thing {
	return one(Gate, npc, mapID, x, y, Thing{To: to, After: after})
}

func leave(mapID, x, y, to int) []Thing {
	return one(Gate, leaveNPC, mapID, x, y, Thing{To: to, Name: leaveName})
}

var fairyLand = Plan{
	Group: 3, Name: "Lục Tiên Cảnh", Gate: 969, MinLevel: 80,
	Maps:       []int{505, 506, 507, 508, 509},
	Quests:     []int{3813, 3814, 3815, 3816, 3817, 3820, 3821},
	Side:       []int{3818},
	Bosses:     []int{967, 984},
	BossesTalk: true,
	Placed: [][]Thing{
		leave(505, 1760, 1310, 35),
		standing(Gate, []int{968}, Thing{To: 506, After: 3813}),
		standing(Door, []int{970, 972, 994, 995, 1038}, Thing{To: 507, After: 3814}),
		standing(Examiner, []int{973, 996, 997, 1002, 1003}, Thing{Item: 1984}),
		standing(Gate, []int{1039}, Thing{To: 508, After: 3816}),
		standing(Gate, []int{819}, Thing{To: 509, After: 3817}),
	},
}

var illusionCave = Plan{
	Group: 1, Name: "Mê Huyễn Động", Gate: 1616, MinLevel: 50,
	Maps:   []int{2003, 2004},
	Quests: []int{5240, 5241, 5242, 5243},
	Placed: [][]Thing{
		leave(2003, 260, 800, 33),
		fight(1619, 2003, 2680, 1380),
		gate(1620, 2003, 240, 620, 2004, 5241),
		fight(1621, 2004, 2200, 1800),
		fight(1622, 2004, 2560, 1140),
		at(2004, soulFlowers, Thing{NPC: 1623, Kind: Gift, Item: 3020, Behind: 1008}),
		fight(1624, 2004, 1478, 1047),
	},
}

var flameAbyss = Plan{
	Group: 4, Name: "Liệt Diễm Thâm Uyên", Gate: 1559, MinLevel: 90,
	Maps:   []int{517, 518, 519, 520},
	Quests: []int{5185, 5186, 5187, 5188},
	Placed: [][]Thing{
		leave(517, 5250, 980, 23),
		at(517, demonCrystals, Thing{NPC: 1561, Kind: Gift, Item: 2825}),
		gate(1563, 517, 1817, 485, 518, 5185),
		fight(1566, 518, 4266, 2094),
		gate(1567, 518, 2700, 1100, 519, 5186),
		at(519, flameDemons, Thing{NPC: 1569, Kind: Fight}),
		one(Fight, 1578, 519, 2000, 1250, Thing{Behind: 962}),
		gate(1579, 519, 2700, 1100, 520, 5187),
		fight(1581, 520, 1180, 1320),
	},
}

var wolfCave = Plan{
	Group: 7, Name: "Trở Về Lang Huyệt", Gate: 992, MinLevel: 100,
	Maps:   []int{510, 511, 512, 513, 514},
	Quests: []int{3986, 3987, 3988, 3989, 3990, 3991, 3992},
	Placed: [][]Thing{
		leave(510, 892, 2156, 28),
		fight(1052, 510, 2450, 1700), fight(1053, 510, 2600, 2050), fight(1054, 510, 3000, 1700), fight(1055, 510, 2950, 2000),
		at(510, seedBeds, Thing{NPC: 1048, Kind: Touch, Name: "Chỗ Gieo Hạt", Done: "Đã gieo 1 Hạt Giống Cây"}),
		at(510, lostChickens, Thing{NPC: 1041, Kind: Touch, Done: "Đã tìm lại 1 con Bát Vị Kê"}),
		at(510, wildMushrooms, Thing{NPC: 1042, Kind: Gift, Item: 2015}),
		gate(1067, 510, 2840, 1933, 511, 3989),
		fight(1058, 511, 4242, 2232), fight(1059, 511, 3096, 738), fight(1060, 511, 918, 540),
		fight(1061, 511, 4176, 3504), fight(1062, 511, 3996, 438),
		gate(1043, 511, 2250, 570, 513, 3990),
		gate(1044, 511, 600, 2330, 512, 3990),
		fight(1063, 513, 2680, 1380),
		gate(921, 513, 540, 1920, 511, 0),
		one(Gate, 921, 512, 2241, 1313, Thing{To: 511, Name: "Phía Tây Lang Huyệt Động Tầng 3 -> Tầng 2"}),
		one(Gate, 1071, 511, 971, 2897, Thing{To: 514, After: 3991, Name: "Lang Huyệt Động Tầng 2 -> Tầng 4"}),
		fight(1065, 514, 1301, 770), fight(1066, 514, 2380, 540),
		gate(926, 514, 1173, 1740, 511, 0),
	},
}

var mosquitoes = Plan{
	Group: 10, Name: "Quỷ Hút Máu", Gate: 1759, MinLevel: 120,
	Maps:   []int{69},
	Quests: []int{5448, 5449, 5450, 5451, 5452},
	Placed: [][]Thing{
		fight(1732, 69, 640, 260), fight(1733, 69, 880, 260), fight(1734, 69, 1170, 300), fight(1735, 69, 1330, 370),
		fight(1736, 69, 450, 700),
		one(Gift, 1738, 69, 400, 630, Thing{Item: 3440, Behind: 1189}),
		fight(1737, 69, 720, 1430),
		one(Gift, 1739, 69, 740, 1330, Thing{Item: 3441, Behind: 1190}),
		fight(1740, 69, 1400, 1385),
		fight(1741, 69, 2050, 1050),
		one(Gate, 1743, 69, 1550, 1030, Thing{To: 67, Name: leaveName}),
	},
}
