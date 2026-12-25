// Swaps one table of the game data while the server runs. The new rows are read into an empty cache first, so a
// failed read keeps the old rows, and a row that was deleted is gone after the swap. Only tables whose rows nobody
// indexes or copies at start may be swapped; they are the keys of liveTables, named as the database names them.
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

var liveTables = map[string]string{
	"bag_contents":             models.TableItemAward,
	"data_tbl_item_template":   models.TableItemTemplate,
	"data_tbl_equipt_template": models.TableEquiptTemplate,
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
	default:
		return fmt.Errorf("unknown table %s", table)
	}
	return nil
}
