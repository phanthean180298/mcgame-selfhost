// Open-sourced by BaoLT

// The stone bag is stored as {"b": {"<slot>": {"g":giid, "n":stackNum, "s":skillId}}} and sent
// as an array where element[slot] = [giid, stackNum, skillId], with null for empty slots.
package petstone

import "strconv"

const (
	bagStateKey = "b"

	MinInlaySlot  = 1
	MaxInlaySlot  = 6
	EnergySlot    = 1
	MaxStoneLevel = 5
)

type BagEntry struct {
	Giid     int
	StackNum int
	SkillID  int
}

type BagState struct {
	Slots map[int]*BagEntry
}

func defaultBagState() *BagState {
	return &BagState{Slots: map[int]*BagEntry{}}
}

func bagStateFromMap(raw map[string]interface{}) *BagState {
	state := defaultBagState()
	if len(raw) == 0 {
		return state
	}
	bagRaw, ok := raw[bagStateKey].(map[string]interface{})
	if !ok {
		return state
	}
	for slotKey, entryRaw := range bagRaw {
		slot, err := strconv.Atoi(slotKey)
		if err != nil || slot < 0 {
			continue
		}
		entryMap, ok := entryRaw.(map[string]interface{})
		if !ok {
			continue
		}
		entry := &BagEntry{}
		if v, ok := intFrom(entryMap["g"]); ok {
			entry.Giid = v
		}
		if v, ok := intFrom(entryMap["n"]); ok {
			entry.StackNum = v
		}
		if v, ok := intFrom(entryMap["s"]); ok {
			entry.SkillID = v
		}
		if entry.Giid <= 0 || entry.StackNum <= 0 {
			continue
		}
		state.Slots[slot] = entry
	}
	return state
}

func (s *BagState) toPersist() map[string]interface{} {
	bag := make(map[string]interface{}, len(s.Slots))
	for slot, entry := range s.Slots {
		if entry == nil || entry.Giid <= 0 || entry.StackNum <= 0 {
			continue
		}
		bag[strconv.Itoa(slot)] = map[string]interface{}{
			"g": entry.Giid,
			"n": entry.StackNum,
			"s": entry.SkillID,
		}
	}
	return map[string]interface{}{bagStateKey: bag}
}

func (s *BagState) maxSlot() int {
	max := -1
	for slot, entry := range s.Slots {
		if entry == nil || entry.Giid <= 0 || entry.StackNum <= 0 {
			continue
		}
		if slot > max {
			max = slot
		}
	}
	return max
}

func (s *BagState) toArray() []interface{} {
	max := s.maxSlot()
	out := make([]interface{}, max+1)
	for slot, entry := range s.Slots {
		if entry == nil || entry.Giid <= 0 || entry.StackNum <= 0 || slot > max {
			continue
		}
		out[slot] = []interface{}{entry.Giid, entry.StackNum, entry.SkillID}
	}
	return out
}

func (s *BagState) freeSlot() int {
	slot := 0
	for {
		if e, ok := s.Slots[slot]; !ok || e == nil || e.Giid <= 0 || e.StackNum <= 0 {
			return slot
		}
		slot++
	}
}

func (s *BagState) addStone(giid, count, skillID int) int {
	if skillID == 0 {
		for slot, entry := range s.Slots {
			if entry != nil && entry.Giid == giid && entry.SkillID == 0 && entry.StackNum > 0 {
				entry.StackNum += count
				return slot
			}
		}
	}
	slot := s.freeSlot()
	s.Slots[slot] = &BagEntry{Giid: giid, StackNum: count, SkillID: skillID}
	return slot
}

func (s *BagState) removeFromSlot(slot, count int) bool {
	entry, ok := s.Slots[slot]
	if !ok || entry == nil || entry.StackNum < count {
		return false
	}
	entry.StackNum -= count
	if entry.StackNum <= 0 {
		delete(s.Slots, slot)
	}
	return true
}

func intFrom(v interface{}) (int, bool) {
	switch typed := v.(type) {
	case int:
		return typed, true
	case int32:
		return int(typed), true
	case int64:
		return int(typed), true
	case float32:
		return int(typed), true
	case float64:
		return int(typed), true
	case string:
		n, err := strconv.Atoi(typed)
		if err != nil {
			return 0, false
		}
		return n, true
	}
	return 0, false
}
