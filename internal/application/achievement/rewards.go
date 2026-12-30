// Open-sourced by BaoLT

// The rewards the original names in the text of an achievement ("Phần thưởng Ấn Chương Trí Tuệ"). The data has no
// column for them, so the texts are written out here. The reward columns of data_tbl_achievement, when filled in, go first.
package achievement

import "mcgame-server/internal/domain/rewardbook"

type Reward struct {
	Item  int
	Medal int
	Title int
	Count int
}

const (
	starSpirit   = 3984
	guildMedal   = 4134
	meritMedal   = 4155
	crystalKey   = 3724
	spiritFruit  = 4029
	petElixir    = 408
	punkBag      = 4846
	bearBag      = 6787
	orangeBanner = 1335
	purpleBanner = 1333
	blueBanner   = 1332
)

var rewardFields = []rewardbook.Field{
	rewardbook.Number("achievement", "Mã thành tựu", 1, 1_000_000),
	rewardbook.OrNone(rewardbook.Item()), rewardbook.Medal(), rewardbook.Title(), rewardbook.Count(),
}

var rewards = rewardbook.New(rewardbook.Table{
	Key: "achievement", Group: rewardbook.GroupGoal, Title: "Thành tựu", Shown: true,
	Note:   "Mỗi dòng một món: vật phẩm, ấn chương hoặc danh hiệu, hai ô kia để 0. Lời thành tựu trong game vẫn ghi quà cũ.",
	Fields: rewardFields,
	Rows: rewardbook.Rows(rewardFields,
		[]float64{1008, starSpirit, 0, 0, 2}, []float64{4004, starSpirit, 0, 0, 2}, []float64{6103, starSpirit, 0, 0, 2},
		[]float64{6170, starSpirit, 0, 0, 3}, []float64{6172, starSpirit, 0, 0, 2}, []float64{6187, starSpirit, 0, 0, 1},
		[]float64{6190, starSpirit, 0, 0, 1}, []float64{6191, starSpirit, 0, 0, 3}, []float64{6192, spiritFruit, 0, 0, 5},
		[]float64{1015, 0, 449, 0, 1}, []float64{1032, 0, 328, 0, 1}, []float64{1035, 0, 361, 0, 1}, []float64{2012, 0, 111, 0, 1},
		[]float64{2015, 0, 23, 0, 1}, []float64{2019, 0, 1, 0, 1}, []float64{2032, 0, 155, 0, 1}, []float64{6026, 0, 394, 0, 1},
		[]float64{6096, 0, 383, 0, 1}, []float64{6102, 0, 416, 0, 1}, []float64{6150, 0, 317, 0, 1}, []float64{6153, 0, 133, 0, 1},
		[]float64{1021, 0, 0, 277, 1}, []float64{2013, 0, 0, 257, 1}, []float64{2017, 0, 0, 256, 1}, []float64{2044, 0, 0, 514, 1},
		[]float64{4013, 0, 0, 275, 1}, []float64{5050, 0, 0, 279, 1}, []float64{6030, 0, 0, 276, 1}, []float64{6078, 0, 0, 278, 1},
		[]float64{6092, 0, 0, 273, 1}, []float64{6203, 0, 0, 336, 1}, []float64{6204, 0, 0, 337, 1}, []float64{6205, 0, 0, 338, 1},
		[]float64{6206, 0, 0, 339, 1}, []float64{6207, 0, 0, 340, 1}, []float64{6226, 0, 0, 344, 1},
		[]float64{6208, guildMedal, 0, 0, 1}, []float64{6209, meritMedal, 0, 0, 3},
		[]float64{6210, guildMedal, 0, 0, 1}, []float64{6210, crystalKey, 0, 0, 1}, []float64{6211, meritMedal, 0, 0, 1},
		[]float64{6212, guildMedal, 0, 0, 2}, []float64{6212, crystalKey, 0, 0, 1},
		[]float64{6245, punkBag, 0, 0, 1}, []float64{6428, bearBag, 0, 0, 1}, []float64{6432, orangeBanner, 0, 0, 1},
		[]float64{6433, purpleBanner, 0, 0, 1}, []float64{6434, blueBanner, 0, 0, 1},
		[]float64{6435, petElixir, 0, 0, 1}, []float64{6436, petElixir, 0, 0, 1}, []float64{6437, petElixir, 0, 0, 1},
	),
})

func RewardsOf(achievementID int) []Reward {
	var found []Reward
	for _, row := range rewards.Where("achievement", achievementID) {
		found = append(found, Reward{Item: row.Int("item"), Medal: row.Int("medal"), Title: row.Int("title"), Count: row.Int("count")})
	}
	return found
}
