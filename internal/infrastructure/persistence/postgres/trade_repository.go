// Trade store: player.execute_trade moves both sides and writes trade_logs in one transaction.
package postgres

import (
	"context"
	"encoding/json"
	"fmt"

	"mcgame-server/internal/application/trade"
	"mcgame-server/internal/domain/audit"
	"mcgame-server/internal/infrastructure/cache"
)

type TradeRepository struct {
	db *Database
}

func NewTradeRepository(db *Database) *TradeRepository {
	return &TradeRepository{db: db}
}

func (r *TradeRepository) ExecuteTrade(ctx context.Context, first trade.Side, second trade.Side, firstMoves []cache.TradeItemMove, secondMoves []cache.TradeItemMove) error {
	firstJSON, err := json.Marshal(firstMoves)
	if err != nil {
		return err
	}
	secondJSON, err := json.Marshal(secondMoves)
	if err != nil {
		return err
	}

	var logID int64
	err = r.db.WithTx(audit.WithReason(ctx, "trade"), func(ctx context.Context) error {
		return r.db.pool.QueryRow(ctx, "select player.execute_trade($1, $2, $3, $4, $5::jsonb, $6, $7, $8::jsonb, $9, $10)",
			first.CharacterID, second.CharacterID,
			first.Money, first.Gold, string(firstJSON),
			second.Money, second.Gold, string(secondJSON),
			petIDsOf(first), petIDsOf(second),
		).Scan(&logID)
	})
	if err != nil {
		return fmt.Errorf("execute trade: %w", err)
	}
	return nil
}

func petIDsOf(side trade.Side) []int64 {
	return append([]int64{}, side.PetIDs...)
}
