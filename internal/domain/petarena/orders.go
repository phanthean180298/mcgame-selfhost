// The orders a player writes down for a pet that fights without its owner. The window of the original
// (AIConfPanel) has twenty four places, one for each round. Fewer orders are used in turn, as its help says,
// and a pet without any order acts by chance. The client writes a target as 1 to 4, or as "50" to "54" for
// a fixed place of the other team, counted from the left of the team window.
package petarena

import (
	"strconv"
)

const (
	MostOrders = 24
	PlainBlow  = 1000
	PlainGuard = 1001

	TargetByChance  = 1
	TargetStrongest = 2
	TargetWeakest   = 3
	TargetFastest   = 4
	TargetPlaces    = 50

	orderAttack = -10
	orderGuard  = -20
	orderSkill  = -50
)

var TeamPlaces = []int{8, 6, 5, 7, 9}

type Order struct {
	Skill  int
	Target int
}

func OrdersOf(raw interface{}) []Order {
	orders := []Order{}
	for _, written := range writtenOrders(raw) {
		if order, ok := orderOf(written); ok {
			orders = append(orders, order)
		}
	}
	return orders
}

func CleanTeam(conf map[string]interface{}, first, last int) map[string]interface{} {
	clean := map[string]interface{}{}
	for place := first; place <= last; place++ {
		key := strconv.Itoa(place)
		entry, _ := conf[key].(map[string]interface{})
		id := wholeNumber(entry["pid"])
		if id <= 0 {
			continue
		}
		clean[key] = map[string]interface{}{"pid": id, "pos": place, "cmdList": cleanOrders(entry["cmdList"])}
	}
	return clean
}

func cleanOrders(raw interface{}) []interface{} {
	clean, filled := make([]interface{}, MostOrders), 0
	for index, written := range writtenOrders(raw) {
		order, ok := orderOf(written)
		if !ok {
			continue
		}
		clean[index] = map[string]interface{}{"action": orderSkill, "id": order.Skill, "level": 1, "t": order.Target}
		filled = index + 1
	}
	return clean[:filled]
}

func writtenOrders(raw interface{}) []interface{} {
	switch list := raw.(type) {
	case []interface{}:
		return list[:min(len(list), MostOrders)]
	case map[string]interface{}:
		orders := make([]interface{}, MostOrders)
		for index := range orders {
			orders[index] = list[strconv.Itoa(index)]
		}
		return orders
	}
	return nil
}

func orderOf(raw interface{}) (Order, bool) {
	written, ok := raw.(map[string]interface{})
	if !ok {
		return Order{}, false
	}
	order := Order{Skill: int(wholeNumber(written["id"])), Target: targetOf(written["t"])}
	switch wholeNumber(written["action"]) {
	case orderAttack:
		order.Skill = PlainBlow
	case orderGuard:
		order.Skill = PlainGuard
	case orderSkill:
	default:
		return Order{}, false
	}
	return order, order.Skill > 0
}

func targetOf(raw interface{}) int {
	target := int(wholeNumber(raw))
	if target >= TargetByChance && target <= TargetFastest || target >= TargetPlaces && target < TargetPlaces+len(TeamPlaces) {
		return target
	}
	return TargetByChance
}

func wholeNumber(raw interface{}) int64 {
	switch number := raw.(type) {
	case float64:
		return int64(number)
	case int64:
		return number
	case int:
		return int64(number)
	case string:
		whole, err := strconv.ParseInt(number, 10, 64)
		if err != nil {
			return 0
		}
		return whole
	}
	return 0
}
