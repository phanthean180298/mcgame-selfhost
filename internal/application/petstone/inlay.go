// Open-sourced by BaoLT

// Stones in pet equipment and skills on energy stones. The equipment item keeps its
// stones (see domain/item/pet_stones.go), so ownership is checked through the item.
// Slot 1 takes only energy stones, and one piece holds one stone per property.
// Refining costs 500 energy for a passive skill and 1000 for an active one. The data
// has no odds, so every skill in the pool is equally likely. A stone taken from a
// stack is split off first, so only that stone gets the skill.
package petstone

import (
	"context"

	domainitem "mcgame-server/internal/domain/item"

	"go.uber.org/zap"
)

const (
	skillTypePassive = 1
	skillTypeSpecial = 2
)

type SetResult struct {
	BagData []interface{}
	SlotID  int
	NewID   int
	SkillID int
	Equip   *domainitem.Item
}

func (s *Service) petEquip(ctx context.Context, charID, equipID int64) (*domainitem.Item, error) {
	it, err := s.items.GetItemByID(ctx, charID, equipID)
	if err != nil {
		return nil, err
	}
	if it == nil || s.items.PetEquipTemplate(it) == nil {
		return nil, ErrNotPetEquip
	}
	return it, nil
}

func (s *Service) checkInlay(stones map[int]domainitem.PetStone, slot int, stone *gamedataStone) error {
	if _, taken := stones[slot]; taken {
		return ErrInlaySlotTaken
	}
	if slot == EnergySlot && stone.energyFlag != 1 {
		return ErrNotEnergyStone
	}
	for _, placed := range stones {
		if other := s.stone(placed.StoneID); other != nil && other.propType == stone.propType {
			return ErrSamePropStone
		}
	}
	return nil
}

func (s *Service) Set(ctx context.Context, charID, equipID int64, slotIndex, stoneBagSlot int) (*SetResult, error) {
	if slotIndex < MinInlaySlot || slotIndex > MaxInlaySlot {
		return nil, ErrInvalidInlaySlot
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	it, err := s.petEquip(ctx, charID, equipID)
	if err != nil {
		return nil, err
	}
	bag, err := s.loadBag(ctx, charID)
	if err != nil {
		return nil, err
	}
	entry := bag.Slots[stoneBagSlot]
	if entry == nil {
		return nil, ErrStoneNotFound
	}
	stone := s.stone(entry.Giid)
	if stone == nil {
		return nil, ErrStoneNotFound
	}
	stones := domainitem.PetStonesOf(it)
	if err := s.checkInlay(stones, slotIndex, stone); err != nil {
		return nil, err
	}
	placed := domainitem.PetStone{StoneID: entry.Giid, SkillID: entry.SkillID}
	stones[slotIndex] = placed
	if !bag.removeFromSlot(stoneBagSlot, 1) {
		return nil, ErrInsufficientQty
	}
	if err := s.saveBag(ctx, charID, bag); err != nil {
		return nil, err
	}
	saved, err := s.items.SavePetEquip(ctx, charID, domainitem.WithPetStones(it, stones))
	if err != nil {
		bag.addStone(placed.StoneID, 1, placed.SkillID)
		if backErr := s.saveBag(ctx, charID, bag); backErr != nil {
			s.logger.Error("petstone: stone lost while inlaying", zap.Int64("char_id", charID), zap.Int("stone_id", placed.StoneID), zap.Error(backErr))
		}
		return nil, err
	}
	return &SetResult{BagData: bag.toArray(), SlotID: slotIndex, NewID: placed.StoneID, SkillID: placed.SkillID, Equip: saved}, nil
}

func (s *Service) Remove(ctx context.Context, charID, equipID int64, slotIndex int) (*SetResult, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	it, err := s.petEquip(ctx, charID, equipID)
	if err != nil {
		return nil, err
	}
	stones := domainitem.PetStonesOf(it)
	stone, ok := stones[slotIndex]
	if !ok {
		return nil, ErrInlaySlotEmpty
	}
	bag, err := s.loadBag(ctx, charID)
	if err != nil {
		return nil, err
	}
	delete(stones, slotIndex)
	saved, err := s.items.SavePetEquip(ctx, charID, domainitem.WithPetStones(it, stones))
	if err != nil {
		return nil, err
	}
	bag.addStone(stone.StoneID, 1, stone.SkillID)
	if err := s.saveBag(ctx, charID, bag); err != nil {
		s.logger.Error("petstone: stone lost while removing", zap.Int64("char_id", charID), zap.Int("stone_id", stone.StoneID), zap.Error(err))
		return nil, err
	}
	return &SetResult{BagData: bag.toArray(), SlotID: slotIndex, Equip: saved}, nil
}

func (s *Service) GetByEid(ctx context.Context, charID, equipID int64) (map[string]interface{}, error) {
	it, err := s.petEquip(ctx, charID, equipID)
	if err != nil {
		return nil, err
	}
	return domainitem.PetStonesWire(domainitem.PetStonesOf(it)), nil
}

type EnergyResult struct {
	Sid     int
	SkillID int
	BagData []interface{}
	NewSid  int
}

func (s *Service) ChangeEnergy(ctx context.Context, charID int64, energyBagSlot, skillType int) (*EnergyResult, error) {
	if skillType != skillTypePassive && skillType != skillTypeSpecial {
		return nil, ErrInvalidSkillType
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	bag, err := s.loadBag(ctx, charID)
	if err != nil {
		return nil, err
	}
	entry, ok := bag.Slots[energyBagSlot]
	if !ok || entry == nil || entry.Giid <= 0 {
		return nil, ErrStoneNotFound
	}
	stone := s.stone(entry.Giid)
	if stone == nil || stone.energyFlag != 1 {
		return nil, ErrNotEnergyStone
	}

	skillID, err := s.drawEnergySkill(skillType)
	if err != nil {
		return nil, err
	}

	cost := energyCostPassive
	if skillType == skillTypeSpecial {
		cost = energyCostSpecial
	}
	char, err := s.loadChar(ctx, charID)
	if err != nil {
		return nil, err
	}
	if char.EnergyStone < cost {
		return nil, ErrInsufficientEnergyStone
	}
	if err := char.DeductCurrency(currencyEnergyStone, cost); err != nil {
		return nil, err
	}
	if err := s.charRepo.Update(ctx, char); err != nil {
		return nil, err
	}

	refinedSlot := energyBagSlot
	if entry.StackNum > 1 {
		entry.StackNum--
		refinedSlot = bag.freeSlot()
		bag.Slots[refinedSlot] = &BagEntry{Giid: entry.Giid, StackNum: 1, SkillID: skillID}
	} else {
		entry.SkillID = skillID
	}
	if err := s.saveBag(ctx, charID, bag); err != nil {
		s.logger.Error("petstone: energyStone deducted but bag save failed",
			zap.Int64("char_id", charID), zap.Int("cost", cost), zap.Int("skill_id", skillID), zap.Error(err))
		return nil, err
	}
	return &EnergyResult{
		Sid:     energyBagSlot,
		SkillID: skillID,
		BagData: bag.toArray(),
		NewSid:  refinedSlot,
	}, nil
}

func (s *Service) drawEnergySkill(skillType int) (int, error) {
	if s.gameData == nil {
		return 0, ErrNoSkillPool
	}
	passive, special := s.gameData.PetStoneExSkillPool()
	pool := passive
	if skillType == skillTypeSpecial {
		pool = special
	}
	skillID := s.pick(pool)
	if skillID <= 0 {
		return 0, ErrNoSkillPool
	}
	return skillID, nil
}
