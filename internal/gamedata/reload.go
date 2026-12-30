// Swaps one table of the game data while the server runs. The new rows are read into an empty cache first, so a
// failed read keeps the old rows, and a row that was deleted is gone after the swap. Only tables whose rows nobody
// indexes or copies at start may be swapped; they are the keys of liveTables, named as the database names them.
// ShopRevision changes with every swap of the shop goods, for those who keep something computed from their prices.
package gamedata

import (
	"context"
	"encoding/json"
	"fmt"
	"maps"
	"slices"

	"go.uber.org/zap"

	"mcgame-server/internal/gamedata/models"
)

const sceneItemTable = "data_tbl_sceneitem_instance"

var liveTables = map[string]string{
	"bag_contents":             models.TableItemAward,
	"data_tbl_item_template":   models.TableItemTemplate,
	"data_tbl_equipt_template": models.TableEquiptTemplate,
	"data_tbl_shop_slot":       models.TableShopSlot,
	"data_tbl_creature_loot":   models.TableCreatureLoot,
	"data_tbl_plan":            models.TablePlan,
	sceneItemTable:             models.TableSceneitemInstance,
}

func LiveTables() []string { return slices.Sorted(maps.Keys(liveTables)) }

func (m *Manager) Reload(ctx context.Context, dbTable string) error {
	table, ok := liveTables[dbTable]
	if !ok {
		return fmt.Errorf("table %s cannot be reloaded while the server runs", dbTable)
	}
	records, err := m.repo.GetAllByTable(ctx, table)
	if err != nil {
		return fmt.Errorf("read %s: %w", dbTable, err)
	}
	if err := m.cache.swapTable(table, records); err != nil {
		return fmt.Errorf("swap %s: %w", dbTable, err)
	}
	m.logger.Info("Game data table reloaded", zap.String("table", dbTable), zap.Int("records", len(records)))
	return nil
}

func (m *Manager) ShopRevision() int64 { return m.cache.ShopRevision() }

func (c *Cache) ShopRevision() int64 {
	c.mu.RLock()
	defer c.mu.RUnlock()
	return c.shopRevision
}

func (c *Cache) swapTable(table string, records []json.RawMessage) error {
	if len(records) == 0 && table != models.TableItemAward {
		return fmt.Errorf("no rows")
	}
	fresh := NewCache(c.logger)
	if err := fresh.LoadTable(table, records); err != nil {
		return err
	}
	c.mu.Lock()
	defer c.mu.Unlock()
	switch table {
	case models.TableItemAward:
		c.itemAwards = fresh.itemAwards
	case models.TableItemTemplate:
		c.items = fresh.items
	case models.TableEquiptTemplate:
		c.equipment = fresh.equipment
	case models.TableShopSlot:
		c.shopSlots = fresh.shopSlots
		c.shopRevision++
	case models.TableCreatureLoot:
		c.creatureLoot, c.creatureLootByCid = fresh.creatureLoot, fresh.creatureLootByCid
	case models.TablePlan:
		c.plans = fresh.plans
	case models.TableSceneitemInstance:
		c.sceneItemInstance = fresh.sceneItemInstance
	default:
		return fmt.Errorf("unknown table %s", table)
	}
	return nil
}
