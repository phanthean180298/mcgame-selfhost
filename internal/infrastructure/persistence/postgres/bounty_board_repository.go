// The bounty boards, one row for each character in player.character_bounty_boards.
package postgres

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"time"

	"github.com/jackc/pgx/v5"

	"mcgame-server/internal/domain/quest"
)

type BountyBoardRepository struct {
	db *Database
}

func NewBountyBoardRepository(db *Database) *BountyBoardRepository {
	return &BountyBoardRepository{db: db}
}

func (r *BountyBoardRepository) Get(ctx context.Context, characterID int64) (*quest.BountyBoard, error) {
	var day time.Time
	var offers, colors []byte
	err := r.db.pool.QueryRow(ctx, "select day, offers, colors from player.get_bounty_board($1)", characterID).Scan(&day, &offers, &colors)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, nil
	}
	if err != nil {
		return nil, fmt.Errorf("get bounty board: %w", err)
	}
	board := &quest.BountyBoard{Day: day}
	if err := json.Unmarshal(offers, &board.Offers); err != nil {
		return nil, fmt.Errorf("read bounties: %w", err)
	}
	if err := json.Unmarshal(colors, &board.Colors); err != nil {
		return nil, fmt.Errorf("read colors of bounties: %w", err)
	}
	return board, nil
}

func (r *BountyBoardRepository) Save(ctx context.Context, characterID int64, board *quest.BountyBoard) error {
	offers, err := json.Marshal(append([]quest.Bounty{}, board.Offers...))
	if err != nil {
		return fmt.Errorf("write bounties: %w", err)
	}
	colors := board.Colors
	if colors == nil {
		colors = map[int]int{}
	}
	colorsJSON, err := json.Marshal(colors)
	if err != nil {
		return fmt.Errorf("write colors of bounties: %w", err)
	}
	if _, err := r.db.pool.Exec(ctx, "select player.save_bounty_board($1, $2::date, $3::jsonb, $4::jsonb)",
		characterID, board.Day.Format(dayLayout), string(offers), string(colorsJSON)); err != nil {
		return fmt.Errorf("save bounty board: %w", err)
	}
	return nil
}
