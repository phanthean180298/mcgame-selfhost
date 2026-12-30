// Landing points of the map gates whose row names no partner gate ("from" is empty). The original client
// data has no link between gates at all, so these are worked out and not copied:
//   - 762 and 768, 3471 and 3472, 1455 and 1456 are pairs INFERRED FROM NAMES: each gate carries the name
//     of the other one's map. They land like every other pair, beside the partner gate.
//   - 757 leads from Vân Đài to Xuất Vân Thôn. Its partner 731 lies on a map that does not exist; NPC 1287
//     stands on the same spot of map 1 and does the way in, so 757 lands beside that NPC.
//   - 2018 and 2020 leave the two farms for Điêu Linh Thôn, where the ferryman of NPC 405 lands people.
//   - 1418 to 1442 and 1779 stand in Kho Báu Đại Mạc. The floors are paired by the names of the gates. On the third
//     floor two circles of the same name lead to each other, as the text of quest 5418 says. INFERRED: of the two
//     exits behind the last boss of that floor, 1422 leads to the fourth floor and back, 1779 to the start of the
//     third, and 1423 beside that start leads out of the dungeon to the messenger of the desert, NPC 198.
//   - 1477, 1478 and 1947 stand in Mật Đạo. The first two carry the name of each other's floor. 1947 leads from the
//     third floor to the second, beside the messenger of the third floor, NPC 1119.
//
// Every point was checked against the ground of the original map: one can stand there and walk to the safe
// point. The other gates without a partner belong to dungeons that cannot be entered yet.
package scene

const besideGate = 100

var landingsWithoutPartner = map[int]TeleportDestination{
	757:  {MapID: 1, X: 1723 + besideGate, Y: 604 + besideGate},
	762:  {MapID: 27, X: 2585 + besideGate, Y: 1787 + besideGate},
	768:  {MapID: 10, X: 1790 + besideGate, Y: 27 + besideGate},
	1418: {MapID: 501, X: 679, Y: 3777},
	1419: {MapID: 500, X: 721, Y: 88},
	1420: {MapID: 502, X: 3720, Y: 259},
	1421: {MapID: 501, X: 4640, Y: 1030},
	1422: {MapID: 503, X: 3403, Y: 1163},
	1423: {MapID: 14, X: 370, Y: 858},
	1424: {MapID: 502, X: 2745, Y: 2115},
	1425: {MapID: 504, X: 1925, Y: 1277},
	1426: {MapID: 503, X: 2169, Y: 1868},
	1427: {MapID: 502, X: 2835, Y: 387},
	1428: {MapID: 502, X: 3488, Y: 1442},
	1429: {MapID: 502, X: 4809, Y: 3236},
	1430: {MapID: 502, X: 4770, Y: 785},
	1431: {MapID: 502, X: 1074, Y: 3163},
	1432: {MapID: 502, X: 2870, Y: 2750},
	1433: {MapID: 502, X: 3221, Y: 3520},
	1434: {MapID: 502, X: 3828, Y: 2737},
	1435: {MapID: 502, X: 4608, Y: 4267},
	1436: {MapID: 502, X: 2778, Y: 4287},
	1437: {MapID: 502, X: 1118, Y: 1167},
	1438: {MapID: 502, X: 207, Y: 3600},
	1439: {MapID: 502, X: 2811, Y: 820},
	1440: {MapID: 502, X: 1861, Y: 3262},
	1441: {MapID: 502, X: 1721, Y: 2080},
	1442: {MapID: 502, X: 1447, Y: 893},
	1455: {MapID: 2000, X: 610 + besideGate, Y: 1374 + besideGate},
	1456: {MapID: 9, X: 256 + besideGate, Y: 957 + besideGate},
	1477: {MapID: 140105, X: 1223, Y: 585},
	1478: {MapID: 140106, X: 200, Y: 133},
	1779: {MapID: 502, X: 3648, Y: 1760},
	1947: {MapID: 140105, X: 400, Y: 150},
	2018: {MapID: 55, X: 770, Y: 245},
	2020: {MapID: 55, X: 770, Y: 245},
	3471: {MapID: 21, X: 51 + besideGate, Y: 1504 + besideGate},
	3472: {MapID: 44, X: 2762 + besideGate, Y: 1633 + besideGate},
}

func LandingWithoutPartner(gateID int) (TeleportDestination, bool) {
	landing, ok := landingsWithoutPartner[gateID]
	return landing, ok
}
