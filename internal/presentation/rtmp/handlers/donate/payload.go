// Donate data as the client reads it. Item types are table numbers: 19 equipment, 29 items, as in mail.
package donate

import (
	"math"

	appdonate "mcgame-server/internal/application/donate"
	"mcgame-server/internal/domain/item"
)

const (
	tableItemTemplate  = 29
	tableEquipTemplate = 19
	maxExactInteger    = 1 << 53
)

func integerAt(args []interface{}, at int) (int64, bool) {
	if at >= len(args) {
		return 0, false
	}
	number, ok := args[at].(float64)
	if !ok || number < 1 || number > maxExactInteger || number != math.Trunc(number) {
		return 0, false
	}
	return int64(number), true
}

func tableOf(itemType item.ItemType) float64 {
	if itemType == item.ItemTypeEquipment {
		return tableEquipTemplate
	}
	return tableItemTemplate
}

func toState(state *appdonate.State) map[string]interface{} {
	milestones := make([]interface{}, 0, len(state.Milestones))
	for _, m := range state.Milestones {
		gifts := make([]interface{}, 0, len(m.Items))
		for _, gift := range m.Items {
			gifts = append(gifts, map[string]interface{}{
				"itemType": tableOf(gift.Type), "itemId": float64(gift.ID), "count": float64(gift.Count), "bound": gift.Bound,
			})
		}
		milestones = append(milestones, map[string]interface{}{
			"id": float64(m.ID), "coin": float64(m.Coin), "name": m.Name, "money": float64(m.Money), "gold": float64(m.Gold),
			"items": gifts, "claimed": m.Claimed,
		})
	}
	goods := make([]interface{}, 0, len(state.Goods))
	for _, g := range state.Goods {
		endsAt := float64(0)
		if g.EndsAt != nil {
			endsAt = float64(g.EndsAt.UnixMilli())
		}
		goods = append(goods, map[string]interface{}{
			"id": float64(g.ID), "itemType": tableOf(g.ItemType), "itemId": float64(g.TemplateID), "count": float64(g.Count),
			"bound": g.Bound, "price": float64(g.Price), "limit": float64(g.Limit), "bought": float64(g.Bought), "endsAt": endsAt,
		})
	}
	return map[string]interface{}{
		"enabled": state.Enabled, "goldPerCoin": float64(state.GoldPerCoin), "donate": float64(state.Donate),
		"coin": float64(state.Coin), "exchanged": float64(state.Exchanged), "milestones": milestones, "goods": goods,
	}
}

func toHistory(entries []appdonate.Entry) []interface{} {
	list := make([]interface{}, 0, len(entries))
	for _, entry := range entries {
		list = append(list, map[string]interface{}{
			"asset": entry.Asset, "amount": float64(entry.Amount), "balance": float64(entry.Balance),
			"reason": entry.Reason, "date": float64(entry.CreatedAt.UnixMilli()),
		})
	}
	return list
}
