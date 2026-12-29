// Hidden stats of single pets that the creature table has no column for: the cut of physical and magic damage and the
// refusal of the six states, in percent. Source: the table of hidden pet stats in the reference folder of the owner,
// approved by the owner on 29 December 2026 (docs/research/2026-12-29_05_DRIVE_CHUAN_SO_VOI_SOURCE_RESEARCH.md, number 9).
// The heads of the table are, by the words of the client (GAMEPREDEF_S 478 to 483): Thất stun, Loạn confusion, Thạch stone,
// Mê sleep, Độc poison, Trào taunt. The refusal of critical blows of the table stands here too.
// Read from other signs, not said by the table: an evolved form keeps the values of its pet, as it keeps chain, counter and
// pierce in the creature table, and Dogi is Võ Sĩ Shiba, the only pet with chain 10, counter 5 and pierce 0.
// Phoenix of the table is not in our data. A pet that is not in the table has none of these and stays as it is.
package pet

type hiddenRates struct {
	cutPhysical, cutMagic                        int
	stun, confusion, stone, sleep, poison, taunt int
	critical                                     int
}

type hiddenPet struct {
	name  string
	ids   []int
	rates hiddenRates
}

var hiddenPets = []hiddenPet{
	{"Đại Thánh Chí Tôn", []int{2145, 2146}, hiddenRates{10, 10, 5, 5, 0, 5, 0, 0, 0}},
	{"Hắc Nhân Mã", []int{1672, 1677}, hiddenRates{20, 20, 10, 42, 10, 35, 0, 0, 0}},
	{"Kỳ Kỳ", []int{1270, 1428}, hiddenRates{5, 5, 0, 40, 0, 0, 0, 0, 0}},
	{"Pony", []int{1177, 1427}, hiddenRates{5, 5, 30, 30, 30, 30, 30, 30, 0}},
	{"Loni", []int{1151, 1426}, hiddenRates{70, 70, 0, 0, 0, 0, 0, 0, 0}},
	{"Camy", []int{1088, 1425}, hiddenRates{10, 10, 0, 60, 5, 10, 0, 0, 0}},
	{"Nấm Điện", []int{953, 1424, 1432}, hiddenRates{10, 10, 5, 5, 5, 5, 0, 5, 0}},
	{"Thỏ Baby", []int{903, 1423}, hiddenRates{20, 20, 5, 40, 5, 30, 0, 0, 0}},
	{"Nhím Xanh", []int{876, 1422}, hiddenRates{40, 40, 8, 8, 0, 8, 15, 15, 8}},
	{"Kim Hổ", []int{735, 1418}, hiddenRates{5, 5, 0, 0, 0, 0, 0, 0, 0}},
	{"Thần Long Viễn Cổ", []int{487, 1415}, hiddenRates{70, 70, 5, 0, 5, 7, 0, 0, 0}},
	{"Tiểu Lương Tử", []int{87, 1410}, hiddenRates{10, 10, 5, 0, 5, 7, 0, 0, 0}},
	{"Ác Ma Quấy Phá", []int{20, 1408}, hiddenRates{10, 10, 5, 0, 5, 7, 0, 0, 0}},
	{"Chiến Dương", []int{2071, 2072}, hiddenRates{20, 20, 0, 0, 0, 0, 0, 0, 0}},
	{"Momo", []int{776, 851, 1419}, hiddenRates{35, 35, 0, 0, 0, 0, 0, 0, 0}},
	{"Công Chúa Ác Ma", []int{722, 1421}, hiddenRates{10, 10, 0, 0, 0, 0, 0, 0, 0}},
	{"Đinh Long", []int{486, 1414}, hiddenRates{70, 70, 5, 0, 5, 7, 0, 0, 0}},
	{"Tinh Linh Hộ Thú", []int{447, 1413}, hiddenRates{15, 0, 2, 2, 2, 2, 0, 0, 0}},
	{"Tân Niên Kim Ngưu", []int{367}, hiddenRates{10, 10, 0, 0, 0, 0, 0, 0, 0}},
	{"Tân Niên Tiểu Ngưu", []int{363, 364, 365, 366}, hiddenRates{5, 5, 0, 0, 0, 0, 0, 0, 0}},
	{"Y Tá MM", []int{71, 1409}, hiddenRates{10, 10, 5, 0, 5, 7, 0, 0, 0}},
	{"Thiên Sứ Mít Ướt", []int{19, 1407}, hiddenRates{10, 10, 5, 0, 5, 7, 0, 0, 0}},
	{"Dứa Mật", []int{488, 1416}, hiddenRates{10, 10, 5, 0, 5, 7, 5, 5, 0}},
	{"Hoàng Tử Thiên Sứ", []int{721, 1420}, hiddenRates{10, 10, 0, 0, 0, 0, 0, 0, 0}},
	{"Dê Con II", []int{728, 1417}, hiddenRates{15, 15, 0, 0, 0, 0, 0, 0, 0}},
	{"Võ Sĩ Shiba", []int{2246, 2247}, hiddenRates{15, 15, 15, 0, 15, 0, 0, 0, 0}},
}

var hiddenRatesByID = indexHiddenRates(hiddenPets)

func indexHiddenRates(pets []hiddenPet) map[int]hiddenRates {
	index := make(map[int]hiddenRates)
	for _, entry := range pets {
		for _, id := range entry.ids {
			index[id] = entry.rates
		}
	}
	return index
}

func (r hiddenRates) byProperty() map[string]int {
	return map[string]int{
		"finalReduceHurt1": r.cutPhysical, "finalReduceHurt2": r.cutMagic,
		"finalResiDizzy": r.stun, "finalResiConfusion": r.confusion, "finalResiLight": r.stone,
		"finalResiSleep": r.sleep, "finalResiPoison": r.poison, "finalResiRage": r.taunt,
		"finalResiCritical": r.critical,
	}
}

func (p *Pet) setHiddenRates() {
	rates, ok := hiddenRatesByID[p.TemplateID]
	if !ok {
		return
	}
	for property, value := range rates.byProperty() {
		p.Property[property] = value
	}
}
