// Open-sourced by BaoLT

// Final chest of the maze, as the client describes it for each colour. Experience is a multiple of the
// base experience of the player's level; reborn players get merit instead. The maze badge is left out,
// because no item with that name exists in the game data.
package maze

const (
	mountFeed   = 3804
	mountEvolve = 3805
	gloryGem    = 3816
)

type Item struct {
	ID, Count int
}

type Award struct {
	ExpRate float64
	Merit   int
	Items   []Item
}

var awards = [MaxChest]Award{
	{5, 1, []Item{{mountFeed, 1}, {gloryGem, 1}}},
	{7.5, 2, []Item{{mountFeed, 2}, {mountEvolve, 1}, {gloryGem, 1}}},
	{12.5, 3, []Item{{mountFeed, 3}, {mountEvolve, 2}, {gloryGem, 2}}},
	{20, 4, []Item{{mountFeed, 4}, {mountEvolve, 5}, {gloryGem, 3}}},
	{35, 5, []Item{{mountFeed, 9}, {mountEvolve, 10}, {gloryGem, 4}}},
}

func AwardFor(chest int) Award {
	return awards[min(max(chest, 1), MaxChest)-1]
}
