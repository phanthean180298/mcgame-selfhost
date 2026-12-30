// Rewards the handlers of the events pay themselves, kept as tables the dashboard can change.
package activity

import "mcgame-server/internal/domain/rewardbook"

var (
	onlineFields = []rewardbook.Field{rewardbook.Number("seconds", "Sau số giây online", 1, 86_400), rewardbook.Item(), rewardbook.Count()}
	onlineGifts  = rewardbook.New(rewardbook.Table{
		Key: "online", Group: rewardbook.GroupDaily, Title: "Quà online theo mốc", Note: "Các mốc nhận lần lượt từ trên xuống, giờ tính từ mốc trước.", Fields: onlineFields,
		Rows: rewardbook.Rows(onlineFields,
			[]float64{60, 1001, 5}, []float64{300, 1002, 5}, []float64{900, 2001, 1}, []float64{1800, 2002, 1}, []float64{3600, 2003, 1}),
	})

	oneItemFields = []rewardbook.Field{rewardbook.Item(), rewardbook.Count()}
	specialGift   = rewardbook.New(rewardbook.Table{
		Key: "special_gift", Group: rewardbook.GroupDaily, Title: "Quà đặc biệt (nút quà trên màn hình)",
		Labels: []string{"Mỗi lần nhận"}, Fields: oneItemFields, Rows: rewardbook.Rows(oneItemFields, []float64{2005, 1}),
	})
	festivalPrize = rewardbook.New(rewardbook.Table{
		Key: "festival", Group: rewardbook.GroupEvent, Title: "Trò chơi lễ hội: vật phẩm khi thắng",
		Labels: []string{"Mỗi lần thắng"}, Fields: oneItemFields, Rows: rewardbook.Rows(oneItemFields, []float64{3804, 1}),
	})

	nineFirst = rewardbook.New(rewardbook.Table{
		Key: "nine_boss_first", Group: rewardbook.GroupFloor, Title: "Chín tầng boss: thắng tầng lần đầu",
		Labels: []string{"Mọi tầng"}, Fields: oneItemFields, Rows: rewardbook.Rows(oneItemFields, []float64{2906, 1}),
	})
	nineDaily = rewardbook.New(rewardbook.Table{
		Key: "nine_boss_daily", Group: rewardbook.GroupFloor, Title: "Chín tầng boss: quà mỗi ngày theo tầng cao nhất",
		Labels: []string{"Tầng 1", "Tầng 2", "Tầng 3", "Tầng 4", "Tầng 5", "Tầng 6", "Tầng 7", "Tầng 8", "Tầng 9"}, Fields: oneItemFields,
		Rows: rewardbook.Rows(oneItemFields, []float64{2843, 1}, []float64{2843, 2}, []float64{2843, 3}, []float64{2843, 4}, []float64{2843, 5},
			[]float64{2843, 6}, []float64{2843, 7}, []float64{2843, 8}, []float64{2843, 9}),
	})

	towerFields = []rewardbook.Field{
		rewardbook.Decimal("exp", "Kinh nghiệm mỗi 10 phút (phần kinh nghiệm cấp)", 0, 10), rewardbook.Decimal("chance", "Khả năng ra tinh hoa Hắc Diệu (0 đến 1)", 0, 1),
	}
	towerRooms = rewardbook.New(rewardbook.Table{
		Key: "tower_room", Group: rewardbook.GroupFloor, Title: "Hắc Ma Tháp: phòng tu luyện",
		Labels: []string{"Phòng chung", "Phòng cao cấp"}, Fields: towerFields, Rows: rewardbook.Rows(towerFields, []float64{0.02, 0.1}, []float64{0.06, 0.3}),
	})
)

func onlineGiftAt(step int) (OnlineRewardConfig, bool) {
	rows := onlineGifts.Rows()
	if step < 0 || step >= len(rows) {
		return OnlineRewardConfig{}, false
	}
	return OnlineRewardConfig{Duration: rows[step].Int("seconds"), ItemID: rows[step].Int("item"), Quantity: rows[step].Int("count"), IsBound: true}, true
}
