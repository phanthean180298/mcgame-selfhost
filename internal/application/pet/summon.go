// Rules the client shows for calling and releasing a pet: a battle pet may be at most five levels above its owner,
// the owner needs the level the creature asks for, and a pet that holds souls cannot be deleted.
// A pet that is gone also leaves its place in the pet guard. FreshPet is the pet for fights between pets, without soul training.
package pet

import (
	"context"
	"strconv"

	domainpet "mcgame-server/internal/domain/pet"
	pkgerrors "mcgame-server/pkg/errors"

	"go.uber.org/zap"
)

const summonLevelAhead = 5

var (
	ErrPetTooStrong = pkgerrors.Refusal("Không thể triệu hồi pet có cấp độ cao hơn cấp độ nhân vật 5 cấp!")
	ErrPetHasSouls  = pkgerrors.Refusal("Pet đã có Mệnh Hồn, không thể xóa")
)

func (s *Service) CheckSummonLevel(ctx context.Context, p *domainpet.Pet) error {
	if s.charRepo == nil {
		return nil
	}
	owner, err := s.charRepo.FindByID(ctx, p.CharacterID)
	if err != nil {
		return err
	}
	if owner == nil {
		return pkgerrors.ErrNotFound
	}
	if p.Level-summonLevelAhead > owner.Level {
		return ErrPetTooStrong
	}
	if s.gameDataManager == nil {
		return nil
	}
	if creature := s.gameDataManager.GetCreature(p.TemplateID); creature != nil && int(creature.UseLv) > owner.Level {
		return ErrPetTooStrong
	}
	return nil
}

func (s *Service) FreshPet(ctx context.Context, petID int64) (*domainpet.Pet, error) {
	p, err := s.petRepo.FindByID(ctx, petID)
	if err != nil {
		return nil, err
	}
	if p == nil {
		return nil, nil
	}
	hp, mp := p.CurrentHP, p.CurrentMP
	s.enrichPetFor(ctx, p, true)
	p.CurrentHP, p.CurrentMP = min(hp, p.MaxHP), min(mp, p.MaxMP)
	return p, nil
}

func (s *Service) StandingPets(ctx context.Context, charID int64) map[int64]bool {
	standing := map[int64]bool{}
	_, state, err := s.loadPetGuardCharacterState(ctx, charID)
	if err != nil {
		return standing
	}
	for sid := 0; sid <= petGuardWarBeasts; sid++ {
		if id := state.PetData[strconv.Itoa(sid)]; id > 0 {
			standing[id] = true
		}
	}
	return standing
}

func (s *Service) leaveGuards(ctx context.Context, charID, petID int64) {
	if s.charRepo == nil || petID <= 0 {
		return
	}
	char, state, err := s.loadPetGuardCharacterState(ctx, charID)
	if err == nil && state.hasPet(petID) {
		for key, id := range state.PetData {
			if id == petID {
				state.PetData[key] = 0
			}
		}
		char.PetGuardData = state.toStoredData()
		err = s.charRepo.Update(ctx, char)
	}
	if err != nil {
		s.logger.Warn("Pet guard place not cleared", zap.Int64("character_id", charID), zap.Int64("pet_id", petID), zap.Error(err))
	}
}
