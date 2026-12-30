// Tables of the game data that are read again while the server runs, after an edit on the dashboard.
package main

import (
	"context"

	"go.uber.org/zap"

	appbossloot "mcgame-server/internal/application/bossloot"
	"mcgame-server/internal/domain/rewardbook"
	"mcgame-server/internal/gamedata"
	"mcgame-server/internal/infrastructure/config/store"
	"mcgame-server/internal/infrastructure/persistence/postgres"
)

const (
	bossLootTable    = "data_tbl_boss_loot"
	rewardTablesName = "reward_tables"
)

func followDataTables(configStore *store.Store, data *gamedata.Manager, bossLoot *appbossloot.Service, rewards func(context.Context) error) {
	configStore.SetDataTableHandler(append(gamedata.LiveTables(), bossLootTable, rewardTablesName), func(ctx context.Context, table string) error {
		switch table {
		case bossLootTable:
			return bossLoot.Load(ctx)
		case rewardTablesName:
			return rewards(ctx)
		default:
			return data.Reload(ctx, table)
		}
	})
}

func openRewardTables(ctx context.Context, repository *postgres.RewardTableRepository, logger *zap.Logger) func(context.Context) error {
	load := func(ctx context.Context) error {
		edited, err := repository.Edited(ctx)
		if err != nil {
			return err
		}
		if err := rewardbook.Apply(edited); err != nil {
			return err
		}
		logger.Info("reward tables read", zap.Int("edited", len(edited)))
		return nil
	}
	if err := repository.Publish(ctx, rewardbook.Tables()); err != nil {
		logger.Error("reward tables not shown on the dashboard", zap.Error(err))
	}
	if err := load(ctx); err != nil {
		logger.Error("reward tables keep the rewards of the code", zap.Error(err))
	}
	return load
}
