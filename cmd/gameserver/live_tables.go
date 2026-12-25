// Tables of the game data that are read again while the server runs, after an edit on the dashboard.
package main

import (
	"context"

	appbossloot "mcgame-server/internal/application/bossloot"
	"mcgame-server/internal/gamedata"
	"mcgame-server/internal/infrastructure/config/store"
)

const bossLootTable = "data_tbl_boss_loot"

func followDataTables(configStore *store.Store, data *gamedata.Manager, bossLoot *appbossloot.Service) {
	configStore.SetDataTableHandler(append(gamedata.LiveTables(), bossLootTable), func(ctx context.Context, table string) error {
		if table == bossLootTable {
			return bossLoot.Load(ctx)
		}
		return data.Reload(ctx, table)
	})
}
