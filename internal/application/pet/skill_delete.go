// Open-sourced by BaoLT

package pet

import (
	"context"
	"errors"

	appitem "mcgame-server/internal/application/item"
	domainitem "mcgame-server/internal/domain/item"
	domainpet "mcgame-server/internal/domain/pet"
	pkgerrors "mcgame-server/pkg/errors"

	"go.uber.org/zap"
)

const petSkillDeleteItemTemplateID = 1364

var (
	ErrPetSkillDeleteItemRequired = errors.New("pet skill delete item required")
)

type PetSkillDeleteResult struct {
	Pet             *domainpet.Pet
	Slot            int
	SlotKey         string
	RemovedSkillID  int
	ConsumedItemID  int64
	ConsumedItemSID int
	RemainingStack  int
	ItemDeleted     bool
	LockedNow       bool
}

func (s *Service) DeletePetSkill(ctx context.Context, charID int64, petID int64, slot int) (*PetSkillDeleteResult, error) {
	if s.petRepo == nil || s.itemRepo == nil {
		return nil, pkgerrors.ErrSystemError
	}
	if slot < 1 || slot > domainpet.TotalPetSkillSlots {
		return nil, pkgerrors.ErrInvalidInput
	}

	p, err := s.getPetAndValidate(ctx, charID, petID)
	if err != nil {
		return nil, err
	}

	ensurePetSkillSlots(p)
	skillID := petSkillSlotValue(p, slot)
	if skillID <= 0 {
		return nil, pkgerrors.ErrInvalidInput
	}

	consumedItem, err := s.petSkillDeleteItem(ctx, charID, p.IsBound())
	if err != nil {
		return nil, err
	}

	originalPet := clonePetSnapshot(p)

	setPetSkillSlotValue(p, slot, 0)
	lockedNow := p.LockBySpending(consumedItem.IsBound)
	s.enrichPet(ctx, p)

	if err := s.petRepo.Save(ctx, p); err != nil {
		return nil, err
	}

	itemDeleted, err := s.consumePetSkillDeleteItem(ctx, consumedItem)
	if err != nil {
		if rollbackErr := s.petRepo.Save(ctx, originalPet); rollbackErr != nil && s.logger != nil {
			s.logger.Error("Failed to rollback pet after petDelSkill consume error",
				zap.Int64("character_id", charID),
				zap.Int64("pet_id", petID),
				zap.Int("slot", slot),
				zap.Error(rollbackErr))
		}
		return nil, err
	}

	result := &PetSkillDeleteResult{
		Pet:             p,
		Slot:            slot,
		SlotKey:         petSkillSlotKey(slot),
		RemovedSkillID:  skillID,
		ConsumedItemID:  consumedItem.ID,
		ConsumedItemSID: consumedItem.CalculateSID(),
		RemainingStack:  consumedItem.StackCount,
		ItemDeleted:     itemDeleted,
		LockedNow:       lockedNow,
	}

	if s.logger != nil {
		s.logger.Info("Pet skill deleted",
			zap.Int64("character_id", charID),
			zap.Int64("pet_id", petID),
			zap.Int("slot", slot),
			zap.Int("skill_id", skillID),
			zap.Int64("item_id", consumedItem.ID),
			zap.Int("remaining_stack", consumedItem.StackCount))
	}

	return result, nil
}

func (s *Service) petSkillDeleteItem(ctx context.Context, charID int64, petBound bool) (*domainitem.Item, error) {
	found := make([]*domainitem.Item, 0)
	for _, slotType := range []domainitem.SlotType{domainitem.SlotTypeBag, domainitem.SlotTypePetItemBag} {
		items, err := s.itemRepo.FindByCharacterAndSlotType(ctx, charID, slotType)
		if err != nil {
			return nil, err
		}
		for _, item := range items {
			if item != nil && item.TemplateID == petSkillDeleteItemTemplateID && item.StackCount > 0 {
				found = append(found, item)
			}
		}
	}
	if len(found) == 0 {
		return nil, ErrPetSkillDeleteItemRequired
	}
	return appitem.OrderForPet(found, 1, petBound)[0], nil
}

func (s *Service) consumePetSkillDeleteItem(ctx context.Context, item *domainitem.Item) (bool, error) {
	item.StackCount--
	if item.StackCount == 0 {
		return true, s.itemRepo.Delete(ctx, item.ID)
	}
	return false, s.itemRepo.UpdateStack(ctx, item.ID, item.StackCount)
}
