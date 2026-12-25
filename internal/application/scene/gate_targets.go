// Landing points of the map gates whose row names no partner gate ("from" is empty). The original client
// data has no link between gates at all, so these are worked out and not copied:
//   - 762 and 768, 3471 and 3472, 1455 and 1456 are pairs INFERRED FROM NAMES: each gate carries the name
//     of the other one's map. They land like every other pair, beside the partner gate.
//   - 757 leads from Vân Đài to Xuất Vân Thôn. Its partner 731 lies on a map that does not exist; NPC 1287
//     stands on the same spot of map 1 and does the way in, so 757 lands beside that NPC.
//   - 2018 and 2020 leave the two farms for Điêu Linh Thôn, where the ferryman of NPC 405 lands people.
//
// Every point was checked against the ground of the original map: one can stand there and walk to the safe
// point. The other gates without a partner belong to dungeons that cannot be entered yet.
package scene

const besideGate = 100

var landingsWithoutPartner = map[int]TeleportDestination{
	757:  {MapID: 1, X: 1723 + besideGate, Y: 604 + besideGate},
	762:  {MapID: 27, X: 2585 + besideGate, Y: 1787 + besideGate},
	768:  {MapID: 10, X: 1790 + besideGate, Y: 27 + besideGate},
	1455: {MapID: 2000, X: 610 + besideGate, Y: 1374 + besideGate},
	1456: {MapID: 9, X: 256 + besideGate, Y: 957 + besideGate},
	2018: {MapID: 55, X: 770, Y: 245},
	2020: {MapID: 55, X: 770, Y: 245},
	3471: {MapID: 21, X: 51 + besideGate, Y: 1504 + besideGate},
	3472: {MapID: 44, X: 2762 + besideGate, Y: 1633 + besideGate},
}

func LandingWithoutPartner(gateID int) (TeleportDestination, bool) {
	landing, ok := landingsWithoutPartner[gateID]
	return landing, ok
}
