// Open-sourced by BaoLT

// Prizes. The rates for keys and charms, the experience and money per monster are the original scripts of
// the three monsters; the plans are rows of the plan table. Which plan belongs to which chest is read from
// the order and value of the four plans that follow the prize bags.
package mirage

import (
	"mcgame-server/internal/application/teamevent"
	"mcgame-server/internal/domain/activity"
	"mcgame-server/internal/domain/rewardbook"
	"mcgame-server/internal/gamedata/models"
)

const (
	CharmPlan = "3-1446"
	charmRate = 0.5
)

type Reward struct {
	Exp     float64
	Money   float64
	KeyRate float64
	KeyPlan string
}

var (
	monsterFields = []rewardbook.Field{
		rewardbook.Decimal("exp", "Kinh nghiệm (lần kinh nghiệm cấp)", 0, 100), rewardbook.Decimal("money", "Tiền (lần kinh nghiệm cấp)", 0, 100),
		rewardbook.Decimal("key", "Khả năng rơi chìa (0 đến 1)", 0, 1),
	}
	monsters = rewardbook.New(rewardbook.Table{
		Key: "mirage_monster", Group: rewardbook.GroupEvent, Title: "Ảo Cảnh: thắng quái",
		Labels: []string{"Quái thường", "Hộ vệ", "Tinh anh"}, Fields: monsterFields,
		Rows: rewardbook.Rows(monsterFields, []float64{1, 0.5, 0.5}, []float64{2, 1, 1}, []float64{3, 1.5, 1}),
	})
	places = rewardbook.New(rewardbook.Table{
		Key: "mirage_place", Group: rewardbook.GroupEvent, Title: "Ảo Cảnh: túi theo hạng", Fields: rewardbook.PlaceFields(),
		Rows: rewardbook.Rows(rewardbook.PlaceFields(),
			[]float64{1, 1, 4612}, []float64{2, 2, 4613}, []float64{3, 3, 4614}, []float64{4, 10, 4615}, []float64{11, 1_000_000, 4616}),
	})
)

func RewardOf(kind int) Reward {
	keys := map[int]string{Imp: "3-1447", Guard: "3-1448", Elite: "3-1449"}
	at := map[int]int{Imp: 0, Guard: 1, Elite: 2}
	if keys[kind] == "" {
		return Reward{}
	}
	row := monsters.Row(at[kind])
	return Reward{Exp: row["exp"], Money: row["money"], KeyRate: row["key"], KeyPlan: keys[kind]}
}

type Lock struct {
	Key  int
	Plan string
}

var Locks = map[int]Lock{
	Gold:    {Key: 4619, Plan: "2-1455"},
	Silver:  {Key: 4618, Plan: "2-1456"},
	Bronze:  {Key: 4617, Plan: "2-1457"},
	Mystery: {Plan: "2-1458"},
}

func (r Reward) Plans(roll func() float64) []string {
	plans := []string{}
	if roll() < charmRate {
		plans = append(plans, CharmPlan)
	}
	if roll() < r.KeyRate {
		plans = append(plans, r.KeyPlan)
	}
	return plans
}

func Pick(rows []*models.PlanTemplate, roll float64) (itemID, count int) {
	total := 0.0
	for _, row := range rows {
		total += row.R
	}
	at := roll * total
	for _, row := range rows {
		if row.R <= 0 {
			continue
		}
		if at -= row.R; at < 0 {
			return int(row.Ii), int(row.N)
		}
	}
	return 0, 0
}

func bags(result teamevent.Result) []int { return rewardbook.Places(places.Rows(), result.Rank) }

func NewAwards(states activity.States) *teamevent.Awards {
	return teamevent.NewAwards(states, "mirage", bags)
}
