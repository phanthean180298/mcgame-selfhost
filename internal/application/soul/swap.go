// Open-sourced by BaoLT

// Soul drag-swap (MoveSoul). The Flash client emits onUpdateSoulSlot{f,sid,newSid,type}
// after a drag completes; the request is core.remote.moveSoul(from, to, petId) from
// SoulSlot.dragDropHandler. Only opened slots of an owned pet can be used, and one pet
// cannot hold two gems of the same kind (answer f=0, the client shows the reason).
//
// Slot ids > petSoulWireOffset address the selected pet's slots (the client strips the
// offset). Type derives from the two endpoints:
//
//	type1 char↔char   (both ids ≤ offset)
//	type2 pet↔pet      (both ids > offset)
//	type3 pet←char-bag (sid is pet, newSid is char)
//	type4 char-bag←pet (sid is char, newSid is pet)
package soul

import (
	"context"
	"sort"
)

const levelPetSlots = 8

func sortedTempIndexes(bag map[int]int) []int {
	idxs := make([]int, 0, len(bag))
	for idx := range bag {
		idxs = append(idxs, idx)
	}
	sort.Ints(idxs)
	return idxs
}

func isPetWire(id int) bool { return id > petSoulWireOffset }

func stripPetWire(id int) int {
	if id > petSoulWireOffset {
		return id - petSoulWireOffset
	}
	return id
}

func swapResult(sid, newSid, swapType int) map[string]any {
	return map[string]any{"f": 1, "sid": sid, "newSid": newSid, "type": swapType}
}

func (s *Service) MoveSoul(ctx context.Context, charID, petID int64, sid, newSid int) (map[string]any, error) {
	if sid == newSid {
		return swapFail(), nil
	}
	charState, err := s.loadCharState(ctx, charID)
	if err != nil {
		return nil, err
	}
	if !isPetWire(sid) && !isPetWire(newSid) {
		if !charSlotOpen(charState, sid) || !charSlotOpen(charState, newSid) {
			return swapFail(), nil
		}
		swapSlots(charState.Slots, sid, newSid)
		if err := s.saveCharState(ctx, charID, charState); err != nil {
			return nil, err
		}
		return swapResult(sid, newSid, 1), nil
	}
	petState, err := s.ownedPetSoul(ctx, charID, petID)
	if err != nil {
		return nil, err
	}
	if isPetWire(sid) && isPetWire(newSid) {
		return s.swapPetPet(ctx, petID, petState, sid, newSid)
	}
	return s.swapPetBag(ctx, charID, petID, charState, petState, sid, newSid)
}

func (s *Service) swapPetPet(ctx context.Context, petID int64, state *PetSoulState, sid, newSid int) (map[string]any, error) {
	a, b := stripPetWire(sid), stripPetWire(newSid)
	if !petSlotOpen(state, a) || !petSlotOpen(state, b) {
		return swapFail(), nil
	}
	swapSlots(state.Slots, a, b)
	if err := s.savePetState(ctx, petID, state); err != nil {
		return nil, err
	}
	return swapResult(sid, newSid, 2), nil
}

func (s *Service) swapPetBag(ctx context.Context, charID, petID int64, charState *CharSoulState, petState *PetSoulState, sid, newSid int) (map[string]any, error) {
	swapType, petSlot, bagSlot := 3, stripPetWire(sid), newSid
	if isPetWire(newSid) {
		swapType, petSlot, bagSlot = 4, stripPetWire(newSid), sid
	}
	if !petSlotOpen(petState, petSlot) || !charSlotOpen(charState, bagSlot) {
		return swapFail(), nil
	}
	if gem, ok := charState.Slots[bagSlot]; ok && s.sameKind(petState.Slots, gem.Sid, petSlot) {
		return swapFail(), nil
	}
	swapAcross(petState.Slots, petSlot, charState.Slots, bagSlot)
	if err := s.savePetState(ctx, petID, petState); err != nil {
		return nil, err
	}
	if err := s.saveCharState(ctx, charID, charState); err != nil {
		return nil, err
	}
	return swapResult(sid, newSid, swapType), nil
}

func charSlotOpen(state *CharSoulState, slot int) bool {
	return slot >= 1 && slot <= state.Open
}

func petSlotOpen(state *PetSoulState, slot int) bool {
	return slot >= 1 && slot <= state.OpenNum || slot > levelPetSlots && slot <= levelPetSlots+state.OpenNum2
}

func swapFail() map[string]any { return map[string]any{"f": 0} }

func swapSlots(slots map[int]SoulSlot, a, b int) {
	av, aok := slots[a]
	bv, bok := slots[b]
	if bok {
		slots[a] = bv
	} else {
		delete(slots, a)
	}
	if aok {
		slots[b] = av
	} else {
		delete(slots, b)
	}
}

func swapAcross(left map[int]SoulSlot, a int, right map[int]SoulSlot, b int) {
	av, aok := left[a]
	bv, bok := right[b]
	if bok {
		left[a] = bv
	} else {
		delete(left, a)
	}
	if aok {
		right[b] = av
	} else {
		delete(right, b)
	}
}
