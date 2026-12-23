// Open-sourced by BaoLT

// Soul exp-pool operations: levelling a gem (soulLevelUp, char + pet variants),
// pouring part of the soul exp pool into a gem (putInToExp), and dissolving gems
// back into the pool (transformExp, single + fast, in the bag and in the panel).
//
// char.SoulExp is the pool. Levelling costs up_exp minus what the gem already holds
// and moves the gem to the next level's row with no exp left over. putInToExp takes a
// share between 0 and 1 of what the gem can still take, as the client's slider sends
// it. Fast dissolving takes unlocked gems below the chosen color, never above blue;
// it needs VIP, and blue needs VIP 5. Locked gems cannot be dissolved.
package soul

import (
	"context"
	"fmt"
	"math"
	"time"

	domainchar "mcgame-server/internal/domain/character"
)

const blueDissolveVIP = 5

func (s *Service) loadChar(ctx context.Context, charID int64) (*domainchar.Character, error) {
	char, err := s.charRepo.FindByID(ctx, charID)
	if err != nil {
		return nil, err
	}
	if char == nil {
		return nil, ErrCharacterNotFound
	}
	return char, nil
}

func (s *Service) SoulLevelUp(ctx context.Context, charID int64, slot int) (map[string]any, int64, error) {
	state, err := s.loadCharState(ctx, charID)
	if err != nil {
		return nil, 0, err
	}
	gem, left, err := s.levelGem(ctx, charID, state.Slots, slot)
	if err != nil {
		return nil, 0, err
	}
	if err := s.saveCharState(ctx, charID, state); err != nil {
		return nil, 0, err
	}
	return slotWire(slot, gem, 0), left, nil
}

func (s *Service) SoulLevelUpPet(ctx context.Context, charID, petID int64, wireSlot int) (map[string]any, int64, error) {
	state, err := s.ownedPetSoul(ctx, charID, petID)
	if err != nil {
		return nil, 0, err
	}
	slot := stripPetWire(wireSlot)
	gem, left, err := s.levelGem(ctx, charID, state.Slots, slot)
	if err != nil {
		return nil, 0, err
	}
	if err := s.savePetState(ctx, petID, state); err != nil {
		return nil, 0, err
	}
	return slotWire(slot, gem, petSoulWireOffset), left, nil
}

func (s *Service) levelGem(ctx context.Context, charID int64, slots map[int]SoulSlot, slot int) (SoulSlot, int64, error) {
	gem, ok := slots[slot]
	if !ok {
		return gem, 0, ErrSlotEmpty
	}
	nextSid, need, err := s.nextLevelSid(gem.Sid)
	if err != nil {
		return gem, 0, err
	}
	char, err := s.loadChar(ctx, charID)
	if err != nil {
		return gem, 0, err
	}
	cost := max(0, need-gem.Exp)
	if char.SoulExp < cost {
		return gem, 0, ErrInsufficientExp
	}
	char.SoulExp -= cost
	if err := s.charRepo.Update(ctx, char); err != nil {
		return gem, 0, fmt.Errorf("soul: spend soul exp: %w", err)
	}
	gem.Sid, gem.Exp = nextSid, 0
	slots[slot] = gem
	return gem, char.SoulExp, nil
}

func (s *Service) PutInToExp(ctx context.Context, charID int64, slot int, share float64) (map[string]any, int64, error) {
	if !(share > 0 && share <= 1) {
		return nil, 0, ErrInsufficientExp
	}
	state, err := s.loadCharState(ctx, charID)
	if err != nil {
		return nil, 0, err
	}
	gem, ok := state.Slots[slot]
	if !ok {
		return nil, 0, ErrSlotEmpty
	}
	_, need, err := s.nextLevelSid(gem.Sid)
	if err != nil {
		return nil, 0, err
	}
	char, err := s.loadChar(ctx, charID)
	if err != nil {
		return nil, 0, err
	}
	amount := int64(math.Round(share * float64(min(need-gem.Exp, char.SoulExp))))
	if amount <= 0 {
		return nil, 0, ErrInsufficientExp
	}
	char.SoulExp -= amount
	if err := s.charRepo.Update(ctx, char); err != nil {
		return nil, 0, fmt.Errorf("soul: pour soul exp: %w", err)
	}
	gem.Exp += amount
	state.Slots[slot] = gem
	if err := s.saveCharState(ctx, charID, state); err != nil {
		return nil, 0, err
	}
	return slotWire(slot, gem, 0), char.SoulExp, nil
}

func (s *Service) TransformExp(ctx context.Context, charID int64, slot int) (map[string]any, error) {
	return s.dissolve(ctx, charID, func(state *CharSoulState) (map[int]SoulSlot, error) {
		gem, ok := state.Slots[slot]
		if !ok {
			return nil, ErrSlotEmpty
		}
		if gem.Lock {
			return nil, ErrSlotLocked
		}
		delete(state.Slots, slot)
		return map[int]SoulSlot{slot: gem}, nil
	}, false)
}

func (s *Service) TransformExpInPanel(ctx context.Context, charID int64, tempIndex int) (map[string]any, error) {
	return s.dissolve(ctx, charID, func(state *CharSoulState) (map[int]SoulSlot, error) {
		sid := state.TempBag[tempIndex]
		if sid <= 0 {
			return nil, ErrTempSlotEmpty
		}
		delete(state.TempBag, tempIndex)
		return map[int]SoulSlot{tempIndex: {Sid: sid}}, nil
	}, false)
}

func (s *Service) TransformAllExp(ctx context.Context, charID int64, threshold int) (map[string]any, error) {
	if err := s.checkFastDissolve(ctx, charID, threshold); err != nil {
		return nil, err
	}
	return s.dissolve(ctx, charID, func(state *CharSoulState) (map[int]SoulSlot, error) {
		taken := map[int]SoulSlot{}
		for idx, gem := range state.Slots {
			if !gem.Lock && s.fastDissolves(gem.Sid, threshold) {
				taken[idx] = gem
				delete(state.Slots, idx)
			}
		}
		return taken, nil
	}, true)
}

func (s *Service) TransformAllExpInPanel(ctx context.Context, charID int64, threshold int) (map[string]any, error) {
	if err := s.checkFastDissolve(ctx, charID, threshold); err != nil {
		return nil, err
	}
	return s.dissolve(ctx, charID, func(state *CharSoulState) (map[int]SoulSlot, error) {
		taken := map[int]SoulSlot{}
		for idx, sid := range state.TempBag {
			if s.fastDissolves(sid, threshold) {
				taken[idx] = SoulSlot{Sid: sid}
				delete(state.TempBag, idx)
			}
		}
		return taken, nil
	}, true)
}

func (s *Service) checkFastDissolve(ctx context.Context, charID int64, threshold int) error {
	char, err := s.loadChar(ctx, charID)
	if err != nil {
		return err
	}
	required := 1
	if threshold >= fastDissolveTop {
		required = blueDissolveVIP
	}
	if char.CurrentPMLevel(time.Now()) < required {
		return ErrVIPRequired
	}
	return nil
}

func (s *Service) dissolve(ctx context.Context, charID int64, take func(*CharSoulState) (map[int]SoulSlot, error), bulk bool) (map[string]any, error) {
	state, err := s.loadCharState(ctx, charID)
	if err != nil {
		return nil, err
	}
	char, err := s.loadChar(ctx, charID)
	if err != nil {
		return nil, err
	}
	taken, err := take(state)
	if err != nil {
		return nil, err
	}
	data := make(map[string]any, len(taken))
	last := 0
	for idx, gem := range taken {
		exp, chip := s.dissolveValue(gem)
		char.SoulExp += exp
		char.SoulChip += chip
		data[formatInt(idx)] = map[string]any{"f": 1, "index": idx}
		last = idx
	}
	if len(taken) > 0 {
		if err := s.saveCharState(ctx, charID, state); err != nil {
			return nil, err
		}
		if err := s.charRepo.Update(ctx, char); err != nil {
			return nil, fmt.Errorf("soul: credit dissolve: %w", err)
		}
	}
	if bulk {
		return map[string]any{"data": data, "soulExp": char.SoulExp, "chip": char.SoulChip}, nil
	}
	return map[string]any{"f": 1, "index": last, "soulExp": char.SoulExp, "chip": char.SoulChip}, nil
}
