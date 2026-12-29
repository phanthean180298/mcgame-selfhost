// Pet books whose name was translated differently from the name of their skill, so that looking for the name finds nothing.
// Each pair agrees in family and grade (the books 4775 to 4779 are for every family), and mostly stands in the same order in both tables.
//   - 4775 to 4779 "Thánh Thú Hủy Diệt": the skills are "Thánh Thú Bảo Hộ" with the same last word and the same effect.
//   - 1145, 1148, 1176, 1293, 1320 to 1322, 1646: the same words in another order or spelling.
//   - 1552 and 1558: the group forms beside 1551 and 1557, which teach the single forms.
//
// Books left without a skill on purpose: 1130 (its skill is an empty row), 2247 to 2249 (test books of the original, no such
// skills), 803, 874, 881 and 889 (their texts name no skill that exists).
// listedNames repairs single names in the lists of the family books 434, 435 and 437.

package pet

var skillOfRenamedBook = map[int]int{
	1145: 3235,
	1148: 2666,
	1176: 3245,
	1293: 3288,
	1320: 3308,
	1321: 3309,
	1322: 3310,
	1552: 3542,
	1558: 3540,
	1646: 3717,
	4775: 6479,
	4776: 6482,
	4777: 6485,
	4778: 6488,
	4779: 6491,
}

var listedNames = map[string]string{
	"đột thứ xung phong": "đột thích xung phong",
	"long nhã lợi xỉ":    "long nha lợi xỉ",
	"vỏ ngoài phóng điệ": "vỏ ngoài phóng điện",
}
