// Open-sourced by BaoLT

// Soul acquisition + movement operations: the preySoul drop pool, the chip-spend
// exchangeSoul, the temp-bag → char-bag putSoulToBag moves (single + all),
// openPetSoulBag (soulExp-gated pet tier-2 slot unlock), and the drag-swap.
//
// CONSUME-THEN-CREDIT: every path persists the currency deduction + state save before
// crediting the gem, so a mid-failure never grants for free.
//
// The drop pool is an estimate, neither the database nor the client holds it: crystal N
// (1..5) draws evenly from the level 1, type -1 gems of color N-1, and the premium draw
// (index 6) from the top color. Rows of type 1 are only for the chip exchange. The table
// is preyOdds in prey_odds.go.
package soul

import (
	"context"
	"fmt"

	"go.uber.org/zap"
)

func exchangeFail(failType int) map[string]any {
	return map[string]any{"type": failType}
}

var soulCrystalCost = [6]int64{4000, 5000, 7000, 9000, 12000, 200}

var soulPetBagAddCost = map[int]int64{
	1: 20000, 2: 25000, 3: 30000, 4: 35000,
	5: 40000, 6: 45000, 7: 50000, 8: 55000,
}

func crystalCost(index int) (int64, bool) {
	if index < 1 || index > len(soulCrystalCost) {
		return 0, false
	}
	return soulCrystalCost[index-1], true
}

func crystalPersistSid(index int) int {
	if index >= 2 && index <= 5 {
		return index
	}
	return 0
}

func (s *Service) firstFreeTempSlot(state *CharSoulState) int {
	for i := 1; i <= maxTempSoulSlots; i++ {
		if _, taken := state.TempBag[i]; !taken {
			return i
		}
	}
	return 0
}

func (s *Service) ExchangeSoul(ctx context.Context, charID int64, soulID int) (map[string]any, error) {
	tpl := s.petSoulTemplate(soulID)
	if tpl == nil || int(tpl.Type) != 1 {
		return exchangeFail(3), nil
	}
	cost := int64(tpl.ReqChip)
	state, err := s.loadCharState(ctx, charID)
	if err != nil {
		return nil, err
	}
	slot := s.firstFreeSlot(state)
	if slot <= 0 {
		return exchangeFail(2), nil
	}
	char, err := s.loadChar(ctx, charID)
	if err != nil {
		return nil, err
	}
	if char.SoulChip < cost {
		return exchangeFail(3), nil
	}
	char.SoulChip -= cost
	if err := s.charRepo.Update(ctx, char); err != nil {
		return nil, fmt.Errorf("soul: exchange spend chip: %w", err)
	}
	gem := SoulSlot{Sid: soulID}
	state.Slots[slot] = gem
	if err := s.saveCharState(ctx, charID, state); err != nil {
		s.logger.Error("soul: exchange deducted but state save failed", zap.Int64("char_id", charID), zap.Error(err))
		return nil, err
	}
	return map[string]any{
		"type":     1,
		"soulData": slotWire(slot, gem, 0),
		"chip":     char.SoulChip,
	}, nil
}
