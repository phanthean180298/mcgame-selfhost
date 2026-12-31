// The ten skills of the Marksman in the chain, level 1 to 10, as data.data_tbl_skill lists them on 31 December 2026.
package main

var arrowCost, arrowShare = []int{20, 30, 30, 60, 60, 100, 100, 200, 200, 300}, []int{110, 120, 130, 145, 160, 175, 190, 210, 230, 250}
var threeCost, threeShare = []int{40, 60, 60, 100, 100, 200, 200, 300, 300, 400}, []int{70, 75, 80, 90, 67, 73, 80, 90, 75, 83}
var fiveCost, fiveShare = []int{60, 100, 100, 200, 200, 400, 400, 800, 800, 1000}, []int{63, 70, 55, 60, 52, 56, 60, 66, 36, 39}
var starCost = []int{75, 125, 125, 250, 250, 500, 500, 1000, 1000, 1250}

func same(element int) []int {
	all := make([]int, 10)
	for i := range all {
		all[i] = element
	}
	return all
}

func from(first int) []int {
	all := make([]int, 10)
	for i := range all {
		all[i] = first + i
	}
	return all
}

var families = []family{
	{"Phi Vũ", 2, []int{water, fire, wind, earth, water, fire, wind, earth, light, dark}, arrowCost, arrowShare, from(1789)},
	{"Băng Trùy", 1, same(water), threeCost, threeShare, from(1819)},
	{"Cuồng Phong Đạn", 1, same(wind), threeCost, threeShare, from(1799)},
	{"Vẫn Thạch", 1, same(earth), threeCost, threeShare, []int{1830, 1829, 1831, 1832, 1833, 1834, 1835, 1836, 1837, 1838}},
	{"Viêm Bạo", 1, same(fire), threeCost, threeShare, from(1840)},
	{"Hải Vương Hống", 0, same(water), fiveCost, fiveShare, from(1862)},
	{"Nộ Hỏa Xung Thiên", 0, same(fire), fiveCost, fiveShare, from(1882)},
	{"Vân Phong Biến Chuyển", 0, same(wind), fiveCost, fiveShare, from(1872)},
	{"Đại Địa Chi Nộ", 0, same(earth), fiveCost, fiveShare, from(1809)},
	{"Tinh Hà Chấn Động", 0, []int{dark, dark, dark, dark, light, light, light, light, dark, light}, starCost, fiveShare, []int{1851, 1852, 1853, 1854, 1855, 1856, 1857, 1859, 1858, 1861}},
}

var shots = func() []shot {
	var all []shot
	for _, f := range families {
		for i, id := range f.ids {
			all = append(all, shot{ID: id, Level: i + 1, Element: f.element[i], Cost: f.cost[i], Mark: f.mark, Share: f.share[i], Name: f.name})
		}
	}
	return all
}()

func arrow(level int) shot { return shots[level-1] }
