// Work on gear while a pet wears it: who wears a piece, and whether it still may after a change.
// A pet is reckoned anew from all it wears each time it is read, so nothing is added up here.
package pet

import (
	"context"

	domainitem "mcgame-server/internal/domain/item"
	domainpet "mcgame-server/internal/domain/pet"
	pkgerrors "mcgame-server/pkg/errors"
)

func (s *Service) WearerOf(ctx context.Context, charID, itemID int64) (*domainpet.Pet, error) {
	pets, err := s.petRepo.FindByCharacterID(ctx, charID)
	if err != nil {
		return nil, err
	}
	for _, p := range pets {
		if wearsPiece(p, itemID) {
			return s.enrichPetPreservingVitals(ctx, p), nil
		}
	}
	return nil, pkgerrors.ErrNotFound
}

func (s *Service) CanStayWorn(ctx context.Context, charID int64, changed *domainitem.Item) bool {
	wearer, err := s.WearerOf(ctx, charID, changed.ID)
	if err != nil || s.gameDataManager == nil {
		return false
	}
	return petCanEquipTemplate(wearer, s.gameDataManager.GetEquipment(changed.TemplateID), s.petSkillClassID(wearer))
}

func wearsPiece(p *domainpet.Pet, itemID int64) bool {
	for slot := 1; p != nil && slot <= domainpet.TotalPetEquipmentSlots; slot++ {
		if p.EquipmentItemID(slot) == itemID {
			return true
		}
	}
	return false
}
