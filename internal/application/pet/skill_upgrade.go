// Raises one pet skill by a level with the skill-up item of the pet's quality: one item for level 2, three for level 3.
package pet

import (
	"context"

	domainpet "mcgame-server/internal/domain/pet"
	"mcgame-server/internal/gamedata/models"
	pkgerrors "mcgame-server/pkg/errors"
)

const petSkillMaxLevel = 3

var (
	petSkillUpItems = map[int]int{1: 1365, 2: 1366, 3: 1367}
	petSkillUpCost  = map[int]int{1: 1, 2: 3}
)

type PetSkillUpgrade struct {
	Pet     *domainpet.Pet
	SlotKey string
	SkillID int
	ItemID  int
	Count   int
}

func (s *Service) PlanPetSkillUpgrade(ctx context.Context, charID, petID int64, slot int) (*PetSkillUpgrade, error) {
	if slot < 1 || slot > domainpet.TotalPetSkillSlots || s.gameDataManager == nil {
		return nil, pkgerrors.ErrInvalidInput
	}
	p, err := s.getPetAndValidate(ctx, charID, petID)
	if err != nil {
		return nil, err
	}
	ensurePetSkillSlots(p)
	current := s.gameDataManager.GetSkill(petSkillSlotValue(p, slot))
	if current == nil || int(current.Level) >= petSkillMaxLevel {
		return nil, pkgerrors.ErrInvalidInput
	}
	next := nextSkillLevel(current, s.gameDataManager.GetSkill(int(current.ID)+1), s.gameDataManager.GetAllSkills())
	if next == nil {
		return nil, pkgerrors.ErrInvalidInput
	}
	creature := s.gameDataManager.GetCreature(p.TemplateID)
	if creature == nil {
		return nil, pkgerrors.ErrInvalidInput
	}
	itemID, ok := petSkillUpItems[int(creature.QLevel)]
	if !ok {
		return nil, pkgerrors.ErrInvalidInput
	}
	return &PetSkillUpgrade{Pet: p, SlotKey: petSkillSlotKey(slot), SkillID: int(next.ID), ItemID: itemID, Count: petSkillUpCost[int(current.Level)]}, nil
}

func (s *Service) ApplyPetSkillUpgrade(ctx context.Context, slot int, plan *PetSkillUpgrade, lockedSpent bool) (bool, error) {
	lockedNow := plan.Pet.LockBySpending(lockedSpent)
	setPetSkillSlotValue(plan.Pet, slot, plan.SkillID)
	s.enrichPet(ctx, plan.Pet)
	return lockedNow, s.petRepo.Save(ctx, plan.Pet)
}

func sameSkillLine(a, b *models.SkillTemplate) bool {
	return a.CreKind == b.CreKind || a.CodeName != "" && a.CodeName == b.CodeName
}

func nextSkillLevel(current, neighbour *models.SkillTemplate, skills []*models.SkillTemplate) *models.SkillTemplate {
	follows := func(skill *models.SkillTemplate) bool {
		return skill != nil && skill.Name == current.Name && int(skill.Level) == int(current.Level)+1
	}
	if follows(neighbour) {
		return neighbour
	}
	var next *models.SkillTemplate
	for _, skill := range skills {
		if follows(skill) && sameSkillLine(skill, current) && (next == nil || int(skill.ID) < int(next.ID)) {
			next = skill
		}
	}
	return next
}
