// Open-sourced by BaoLT

// Final chest of the maze, as the client describes it for each colour. Experience is a multiple of the
// base experience of the player's level; reborn players get merit instead. The orange chest always holds
// a maze badge (Ấn Chương Mê Trận); the other chests only have a chance the client never prints, so they
// give none until that chance is decided.
package maze

import "mcgame-server/internal/domain/rewardbook"

const (
	mountFeed   = 3804
	mountEvolve = 3805
	gloryGem    = 3816
	mazeBadge   = 122
)

type Item struct {
	ID, Count int
}

type Award struct {
	ExpRate float64
	Merit   int
	Items   []Item
	Medal   int
}

var (
	chestLabels = []string{"Rương Trắng", "Rương Lục", "Rương Lam", "Rương Tím", "Rương Cam"}
	chestFields = []rewardbook.Field{
		rewardbook.Decimal("exp", "Kinh nghiệm (lần kinh nghiệm cấp)", 0, 100), rewardbook.Number("merit", "Công đức khi đã chuyển sinh", 0, 1000), rewardbook.Medal(),
	}
	chestItemFields = []rewardbook.Field{rewardbook.Number("chest", "Rương (1 Trắng đến 5 Cam)", 1, MaxChest), rewardbook.Item(), rewardbook.Count()}

	chests = rewardbook.New(rewardbook.Table{
		Key: "maze_chest", Group: rewardbook.GroupFloor, Title: "Mê Trận: kinh nghiệm và ấn chương của rương cuối", Shown: true,
		Labels: chestLabels, Fields: chestFields,
		Rows: rewardbook.Rows(chestFields, []float64{5, 1, 0}, []float64{7.5, 2, 0}, []float64{12.5, 3, 0}, []float64{20, 4, 0}, []float64{35, 5, mazeBadge}),
	})
	chestItems = rewardbook.New(rewardbook.Table{
		Key: "maze_item", Group: rewardbook.GroupFloor, Title: "Mê Trận: vật phẩm của rương cuối", Shown: true,
		Fields: chestItemFields,
		Rows: rewardbook.Rows(chestItemFields,
			[]float64{1, mountFeed, 1}, []float64{1, gloryGem, 1},
			[]float64{2, mountFeed, 2}, []float64{2, mountEvolve, 1}, []float64{2, gloryGem, 1},
			[]float64{3, mountFeed, 3}, []float64{3, mountEvolve, 2}, []float64{3, gloryGem, 2},
			[]float64{4, mountFeed, 4}, []float64{4, mountEvolve, 5}, []float64{4, gloryGem, 3},
			[]float64{5, mountFeed, 9}, []float64{5, mountEvolve, 10}, []float64{5, gloryGem, 4},
		),
	})
)

func AwardFor(chest int) Award {
	chest = min(max(chest, 1), MaxChest)
	row := chests.Row(chest - 1)
	award := Award{ExpRate: row["exp"], Merit: row.Int("merit"), Medal: row.Int("medal")}
	for _, item := range chestItems.Where("chest", chest) {
		award.Items = append(award.Items, Item{ID: item.Int("item"), Count: item.Int("count")})
	}
	return award
}
