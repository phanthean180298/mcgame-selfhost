// Open-sourced by BaoLT

// Stones set in pet equipment. The client reads them from the equipment's "flag3"
// text as {"slot":[stoneId,0,skillId]}, so the item itself keeps them and they move
// with it.
package item

import (
	"encoding/json"
	"strconv"
)

const petStonesKey = "flag3"

type PetStone struct {
	StoneID int
	SkillID int
}

func PetStonesOf(it *Item) map[int]PetStone {
	stones := map[int]PetStone{}
	if it == nil {
		return stones
	}
	text, _ := it.Properties[petStonesKey].(string)
	if text == "" {
		return stones
	}
	var raw map[string][]int
	if json.Unmarshal([]byte(text), &raw) != nil {
		return stones
	}
	for key, values := range raw {
		slot, err := strconv.Atoi(key)
		if err != nil || len(values) < 3 || values[0] <= 0 {
			continue
		}
		stones[slot] = PetStone{StoneID: values[0], SkillID: values[2]}
	}
	return stones
}

func PetStonesWire(stones map[int]PetStone) map[string]interface{} {
	wire := make(map[string]interface{}, len(stones))
	for slot, stone := range stones {
		wire[strconv.Itoa(slot)] = []interface{}{stone.StoneID, 0, stone.SkillID}
	}
	return wire
}

func WithPetStones(it *Item, stones map[int]PetStone) *Item {
	changed := *it
	changed.Properties = make(map[string]interface{}, len(it.Properties)+1)
	for key, value := range it.Properties {
		changed.Properties[key] = value
	}
	changed.Properties[petStonesKey] = nil
	if len(stones) > 0 {
		if text, err := json.Marshal(PetStonesWire(stones)); err == nil {
			changed.Properties[petStonesKey] = string(text)
		}
	}
	return &changed
}
