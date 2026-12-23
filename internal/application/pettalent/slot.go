// Open-sourced by BaoLT

// Pet Talent slot upgrade: upTalentSlotLv. Only slot indices 1-9 (fixed-attribute
// talent slots) are upgradeable. The next-level record is FindPetTalentBySidLv(
// sid, currentLv+1); its up_exp is the pvePoint cost, or ceil(up_exp*goldRate) when
// paying with gold. The new Tal[sid] = the next record id and a {sid:newTid} delta
// is returned to merge into the client's petTalentData.tal.
package pettalent

import (
	"context"
	"math"

	"mcgame-server/internal/gamedata/models"
)

func (s *Service) slotRecord(sid, lv int) *models.PetTalentTemplate {
	if slotIndexOf(sid) <= maxUpSlot {
		return s.gameData.FindPetTalentBySidLv(sid, lv)
	}
	for _, rec := range s.gameData.GetAllPetTalents() {
		if int(rec.Sid) == sid && int(rec.Lv) == lv && rec.PropType == 0 {
			return rec
		}
	}
	return nil
}

func (s *Service) UpTalentSlotLv(ctx context.Context, charID int64, sid int, useGold bool) (map[string]interface{}, error) {
	idx := slotIndexOf(sid)
	if pageOf(sid) < 1 || pageOf(sid) > 4 || idx < minSlotIndex || idx > maxSlotIndex {
		return nil, ErrInvalidSlot
	}
	s.opMu.Lock()
	defer s.opMu.Unlock()
	state, err := s.loadState(ctx, charID)
	if err != nil {
		return nil, err
	}

	currentLv := s.talentLevel(state.Tal[sid])
	if currentLv >= maxSlotLevel {
		return nil, ErrMaxSlotLevel
	}
	next := s.slotRecord(sid, currentLv+1)
	if next == nil {
		return nil, ErrTalentNotFound
	}
	if err := s.checkSocketUnlock(state, sid); err != nil {
		return nil, err
	}

	char, err := s.loadChar(ctx, charID)
	if err != nil {
		return nil, err
	}
	if char.Level < int(next.Rlv) {
		return nil, ErrLevelTooLow
	}
	if useGold {
		gold := int(math.Ceil(next.UpExp * goldRate))
		if err := deductGold(char, gold); err != nil {
			return nil, err
		}
	} else {
		if err := deductPve(char, int(next.UpExp)); err != nil {
			return nil, err
		}
	}
	if err := s.charRepo.Update(ctx, char); err != nil {
		return nil, err
	}

	newTid := int(next.ID)
	state.Tal[sid] = newTid
	if err := s.saveState(ctx, charID, state); err != nil {
		return nil, err
	}
	return map[string]interface{}{itoa(sid): newTid}, nil
}
