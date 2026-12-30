// What a secret merchant gives, kept as tables the dashboard changes while the server runs. Greeting: one supply chest.
// Robbing: one random item of the gold shop, or a stone against bad states at 30 % of the weight of the others. 200 gold: a pet of the gold shop, green or better. 80 gold: an elementary book of
// passive skills, and by the chance "extra_book" (10 %, Phan, 30 Dec 2026) one of the intermediate books too. Source: mc.lezi.com/info.php?id=1764, which asks 20 gold for one of five pets. Phan chose on 30 Dec 2026:
// ten times the price, the pets of the shops 67 and 123 without Võ Sĩ Shiba, Jery, the Tứ Linh (Lôi Lân Ảnh, Bạch Hổ, Huyền Minh, Kim Tước), Hổ Bì Dương
// and Nấm Điện, pets of 1,788 gold half as often as the others, purple 3 % and orange 0.2 %. The merchants stay off in npcplan
// until Phan has approved the rest. Growth: blue as in the shop, purple and orange as in most bags.
package merchant

import (
	"math/rand/v2"
	"time"

	"mcgame-server/internal/application/merchants"
	"mcgame-server/internal/domain/npcplan"
	"mcgame-server/internal/domain/rewardbook"
)

const eventName = "Thương Nhân Thần Bí: "

var (
	colours = []string{"green", "blue", "purple", "orange"}

	ruleFields = []rewardbook.Field{
		rewardbook.Number("pet_price", "Giá mua pet (vàng)", 1, 1_000_000), rewardbook.Number("book_price", "Giá mua sách (vàng)", 1, 1_000_000),
		rewardbook.Number("at_once", "Số thương nhân có mặt cùng lúc", 1, float64(len(npcplan.Merchants()))),
		rewardbook.Number("wait", "Số phút chờ người thay sau khi bị tìm thấy", 1, 1440),
		rewardbook.Number("stay", "Số phút đứng rồi đổi bản đồ (0 là đứng đến khi bị tìm thấy)", 0, 1440),
		rewardbook.Decimal("extra_book", "Tỉ lệ thêm 1 sách trung cấp khi mua sách (%)", 0, 100),
	}
	rules = rewardbook.New(rewardbook.Table{
		Key: "merchant_rules", Group: rewardbook.GroupEvent, Title: eventName + "giá và số lượng", Note: "Mở, tắt, lịch và vị trí chỉnh ở trang NPC sự kiện.",
		Labels: []string{"Đang áp dụng"}, Fields: ruleFields, Rows: rewardbook.Rows(ruleFields, []float64{200, 80, 5, 30, 0, 10}),
	})

	itemField  = []rewardbook.Field{rewardbook.Item()}
	fixedItems = rewardbook.New(rewardbook.Table{
		Key: "merchant_items", Group: rewardbook.GroupEvent, Title: eventName + "chào hỏi và mua sách", Note: "Mỗi lần nhận 1 món, có khóa.",
		Labels: []string{"Chào hỏi", "Mua sách"}, Fields: itemField, Rows: rewardbook.Rows(itemField, []float64{1385}, []float64{1370}),
	})

	shareField = rewardbook.Decimal("share", "Trọng số", 0, 10_000)
	robFields  = []rewardbook.Field{rewardbook.Item(), shareField}
	robItems   = rewardbook.New(rewardbook.Table{
		Key: "merchant_rob", Group: rewardbook.GroupEvent, Title: eventName + "cướp hàng", Note: "Ra 1 món, có khóa. Trọng số càng lớn càng dễ ra.",
		Fields: robFields, Rows: append(
			equalShares(robFields, 10, 5, 14, 15, 47, 48, 49, 298, 721, 790, 1034, 1361, 1402, 1406, 2274, 2297, 2514, 2992, 3400, 3804),
			equalShares(robFields, 3, 74, 75, 76, 77, 78, 79, 80, 2253)...),
	})

	extraBooks = rewardbook.New(rewardbook.Table{
		Key: "merchant_books", Group: rewardbook.GroupEvent, Title: eventName + "sách trung cấp được thêm", Note: "Khi trúng thì ra thêm 1 cuốn, có khóa. Trọng số càng lớn càng dễ ra.",
		Fields: robFields, Rows: equalShares(robFields, 1, 1386, 1387, 1388, 1389, 1390, 1391, 1392, 1393, 1394, 1395, 1396),
	})

	petFields = []rewardbook.Field{rewardbook.Pet(), shareField}
	petKinds  = rewardbook.New(rewardbook.Table{
		Key: "merchant_pets", Group: rewardbook.GroupEvent, Title: eventName + "loại pet", Note: "Ra 1 pet, có khóa. Trọng số càng lớn càng dễ ra.",
		Fields: petFields, Rows: append(
			equalShares(petFields, 2, 486, 447, 455, 487, 488, 71, 87, 721, 722, 728, 1088, 1177, 2221, 2249, 903, 1270, 2071, 2277),
			equalShares(petFields, 1, 735, 776, 876, 1151, 1672, 2145)...),
	})

	colourFields = []rewardbook.Field{rewardbook.Decimal("share", "Tỉ lệ (%)", 0, 100)}
	petColours   = rewardbook.New(rewardbook.Table{
		Key: "merchant_colours", Group: rewardbook.GroupEvent, Title: eventName + "màu của pet", Note: "Nếu tổng khác 100 thì máy chủ chia lại theo tỉ lệ, xem cột Tỉ lệ thật.",
		Labels: []string{"Lục", "Lam", "Tím", "Cam"}, Fields: colourFields, Rows: rewardbook.Rows(colourFields, []float64{76.8}, []float64{20}, []float64{3}, []float64{0.2}),
	})

	growthFields = []rewardbook.Field{
		rewardbook.Decimal("green", "Lục", 1.11, 1.3), rewardbook.Decimal("blue", "Lam", 1.31, 1.6),
		rewardbook.Decimal("purple", "Tím", 1.61, 2), rewardbook.Decimal("orange", "Cam", 2.01, 2.5),
	}
	petGrowth = rewardbook.New(rewardbook.Table{
		Key: "merchant_growth", Group: rewardbook.GroupEvent, Title: eventName + "phẩm chất của pet theo màu", Note: "Phẩm chất làm đổi sức mạnh của pet nhận được.",
		Labels: []string{"Đang áp dụng"}, Fields: growthFields, Rows: rewardbook.Rows(growthFields, []float64{1.3, 1.5, 1.9, 2.5}),
	})
)

func equalShares(fields []rewardbook.Field, share float64, ids ...int) []rewardbook.Row {
	values := make([][]float64, len(ids))
	for i, id := range ids {
		values[i] = []float64{float64(id), share}
	}
	return rewardbook.Rows(fields, values...)
}

func Limits() merchants.Limits {
	row := rules.Row(0)
	minutes := func(key string) time.Duration { return time.Duration(row.Int(key)) * time.Minute }
	return merchants.Limits{AtOnce: row.Int("at_once"), Wait: minutes("wait"), Stay: minutes("stay")}
}

func draw(rows []rewardbook.Row, roll float64) int {
	total := 0.0
	for _, row := range rows {
		total += row["share"]
	}
	rest, last := roll*total, -1
	for at, row := range rows {
		if row["share"] <= 0 {
			continue
		}
		last = at
		if rest < row["share"] {
			return at
		}
		rest -= row["share"]
	}
	return last
}

func drawID(rows []rewardbook.Row, key string) int {
	at := draw(rows, rand.Float64())
	if at < 0 {
		return 0
	}
	return rows[at].Int(key)
}

func drawExtraBook(roll float64) int {
	if roll*100 >= rules.Row(0)["extra_book"] {
		return 0
	}
	return drawID(extraBooks.Rows(), "item")
}

func drawGrowth() float64 {
	at := draw(petColours.Rows(), rand.Float64())
	if at < 0 {
		return 0
	}
	return petGrowth.Row(0)[colours[at]]
}
