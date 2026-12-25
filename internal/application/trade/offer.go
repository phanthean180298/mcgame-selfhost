// Helpers around an offer: copies, places, and what the other side is told.
package trade

import (
	"sort"
	"strconv"
)

func cloneOffer(source *tradeOffer) *tradeOffer {
	if source == nil {
		return nil
	}
	items := make(map[int]*offeredItem, len(source.Items))
	for slot, entry := range source.Items {
		items[slot] = &offeredItem{
			Slot:     entry.Slot,
			ItemID:   entry.ItemID,
			SID:      entry.SID,
			Mark:     entry.Mark,
			Snapshot: cloneMap(entry.Snapshot),
		}
	}
	petIDs := make([]int64, len(source.PetIDs))
	copy(petIDs, source.PetIDs)
	return &tradeOffer{
		Money:     source.Money,
		Gold:      source.Gold,
		PetIDs:    petIDs,
		Pets:      source.Pets,
		Items:     items,
		Locked:    source.Locked,
		Confirmed: source.Confirmed,
	}
}

func normalizePetIDs(input []int64) []int64 {
	normalized := make([]int64, maxTradePets)
	for i := 0; i < maxTradePets; i++ {
		normalized[i] = -1
	}
	for idx, value := range input {
		if idx >= maxTradePets {
			break
		}
		normalized[idx] = value
	}
	return normalized
}

func buildOfferCallback(offer *tradeOffer) map[string]interface{} {
	itemList := make(map[string]interface{}, len(offer.Items))
	for _, slot := range sortedItemSlots(offer.Items) {
		entry := offer.Items[slot]
		itemList[strconv.Itoa(slot)] = cloneMap(entry.Snapshot)
	}
	petIDs := make([]int64, len(offer.PetIDs))
	copy(petIDs, offer.PetIDs)
	pets := make(map[string]interface{}, len(offer.Pets))
	for petID, entry := range offer.Pets {
		pets[strconv.FormatInt(petID, 10)] = cloneMap(entry.Snapshot)
	}
	return map[string]interface{}{
		"pets":     pets,
		"money":    offer.Money,
		"gold":     offer.Gold,
		"itemList": itemList,
		"petIds":   petIDs,
	}
}

func buildOfferRestores(session *tradeSession) map[int64][]TradeItemSlot {
	if session == nil {
		return nil
	}
	restores := make(map[int64][]TradeItemSlot, len(session.Offers))
	for charID, offer := range session.Offers {
		if offer == nil {
			continue
		}
		restores[charID] = offerItemSlots(offer.Items)
	}
	return restores
}

func offeredItemIDs(items map[int]*offeredItem) []int64 {
	ids := make([]int64, 0, len(items))
	for _, slot := range sortedItemSlots(items) {
		ids = append(ids, items[slot].ItemID)
	}
	return ids
}

func offerItemSlots(items map[int]*offeredItem) []TradeItemSlot {
	if len(items) == 0 {
		return nil
	}
	out := make([]TradeItemSlot, 0, len(items))
	for _, slot := range sortedItemSlots(items) {
		entry := items[slot]
		out = append(out, TradeItemSlot{
			ItemID: entry.ItemID,
			SID:    entry.SID,
		})
	}
	return out
}

func sortedItemSlots(items map[int]*offeredItem) []int {
	keys := make([]int, 0, len(items))
	for slot := range items {
		keys = append(keys, slot)
	}
	sort.Ints(keys)
	return keys
}

func cloneMap(source map[string]interface{}) map[string]interface{} {
	if source == nil {
		return map[string]interface{}{}
	}
	cloned := make(map[string]interface{}, len(source))
	for key, value := range source {
		cloned[key] = value
	}
	return cloned
}
