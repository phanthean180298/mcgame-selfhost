// New bag items as the jsonb that player.insert_bag_items reads.
package postgres

import (
	"encoding/json"
	"errors"

	"mcgame-server/internal/domain/item"
)

var errItemIDs = errors.New("the database returned a different number of items")

type bagItemRow struct {
	TemplateID    int            `json:"template_id"`
	ItemType      item.ItemType  `json:"item_type"`
	SlotIndex     int            `json:"slot_index"`
	StackCount    int            `json:"stack_count"`
	IsBound       bool           `json:"is_bound"`
	Durability    *int           `json:"durability"`
	MaxDurability *int           `json:"max_durability"`
	EnchantLevel  int            `json:"enchant_level"`
	StarLevel     int            `json:"star_level"`
	ColorCode     int            `json:"color_code"`
	Properties    map[string]any `json:"properties"`
}

func bagItemsJSON(items []*item.Item) (string, error) {
	rows := make([]bagItemRow, 0, len(items))
	for _, it := range items {
		rows = append(rows, bagItemRow{
			TemplateID: it.TemplateID, ItemType: it.ItemType, SlotIndex: it.SlotIndex, StackCount: it.StackCount,
			IsBound: it.IsBound, Durability: it.Durability, MaxDurability: it.MaxDurability,
			EnchantLevel: it.EnchantLevel, StarLevel: it.StarLevel, ColorCode: it.ColorCode, Properties: it.Properties,
		})
	}
	raw, err := json.Marshal(rows)
	return string(raw), err
}

func assignItemIDs(items []*item.Item, ids []int64) error {
	if len(items) != len(ids) {
		return errItemIDs
	}
	for i, it := range items {
		it.ID = ids[i]
	}
	return nil
}
