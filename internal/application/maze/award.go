// Open-sourced by BaoLT

// Final chest of the maze, as the client describes it for each colour. Experience is a multiple of the
// base experience of the player's level; reborn players get merit instead. The orange chest always holds
// a maze badge (Ấn Chương Mê Trận); the other chests only have a chance the client never prints, so they
// give none until that chance is decided.
package maze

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

var awards = [MaxChest]Award{
	{5, 1, []Item{{mountFeed, 1}, {gloryGem, 1}}, 0},
	{7.5, 2, []Item{{mountFeed, 2}, {mountEvolve, 1}, {gloryGem, 1}}, 0},
	{12.5, 3, []Item{{mountFeed, 3}, {mountEvolve, 2}, {gloryGem, 2}}, 0},
	{20, 4, []Item{{mountFeed, 4}, {mountEvolve, 5}, {gloryGem, 3}}, 0},
	{35, 5, []Item{{mountFeed, 9}, {mountEvolve, 10}, {gloryGem, 4}}, mazeBadge},
}

func AwardFor(chest int) Award {
	return awards[min(max(chest, 1), MaxChest)-1]
}
