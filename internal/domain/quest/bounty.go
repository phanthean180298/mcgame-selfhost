// The bounty board of a character: the quests hanging there today, and the colors of the bounties
// in progress. The color multiplies the reward (CALLBOARD_AWARD_NUM) and is not in the quest data.
package quest

import (
	"context"
	"time"
)

type Bounty struct {
	QuestID int  `json:"id"`
	Color   int  `json:"c"`
	Taken   bool `json:"t,omitempty"`
}

type BountyBoard struct {
	Day    time.Time
	Offers []Bounty
	Colors map[int]int
}

type BountyBoards interface {
	Get(ctx context.Context, characterID int64) (*BountyBoard, error)
	Save(ctx context.Context, characterID int64, board *BountyBoard) error
}
