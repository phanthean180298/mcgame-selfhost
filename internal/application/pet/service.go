// Open-sourced by BaoLT

// Pet service handles pet lifecycle and management use cases.
// Provides pet list, following, naming, cultivation, evolution, fusion, and skills.
// Supports Phase 4A-C pet systems with stars, feathers, and aptitude improvements.
package pet

import (
	"context"
	"unicode/utf8"

	"mcgame-server/internal/domain/character"
	domainitem "mcgame-server/internal/domain/item"
	domainpet "mcgame-server/internal/domain/pet"
	"mcgame-server/internal/gamedata"
	pkgerrors "mcgame-server/pkg/errors"

	"go.uber.org/zap"
)

type Service struct {
	petRepo              domainpet.Repository
	itemRepo             domainitem.Repository
	charRepo             character.Repository
	featureBonusProvider FeatureBonusProvider
	runeBonusProvider    RuneBonusProvider
	soulProvider         PetSoulProvider
	gameDataManager      *gamedata.Manager
	logger               *zap.Logger
	ownerPassives        OwnerPassiveProvider
	foodBuffs            domainpet.FoodBuffRepository
	placeOpener          PlaceOpener
}

const (
	defaultPetSlotOpenCost = 20
	petSlotOpenItemID      = 326
	maxPetNameLength       = 12
)

func NewService(petRepo domainpet.Repository, logger *zap.Logger) *Service {
	return &Service{
		petRepo: petRepo,
		logger:  logger,
	}
}

type FeatureBonusProvider interface {
	AggregatePetBonuses(ctx context.Context, petID int64) (domainpet.EquipmentStatBonuses, domainpet.SkillStatBonuses)
	HandbookBonuses(ctx context.Context, charID int64) domainpet.SkillStatBonuses
	ContractBonuses(ctx context.Context, charID int64) domainpet.SkillStatBonuses
	TalentBonuses(ctx context.Context, charID int64) domainpet.SkillStatBonuses
	MedalBonuses(ctx context.Context, charID int64) domainpet.SkillStatBonuses
	PracticeBonuses(ctx context.Context, charID int64) domainpet.SkillStatBonuses
	RealSoulBonuses(ctx context.Context, charID int64) domainpet.SkillStatBonuses
	SoulTrainingBonuses(ctx context.Context, charID int64) domainpet.SkillStatBonuses
}

type PetSoulProvider interface {
	PetSoulInfo(ctx context.Context, petID int64) map[string]interface{}
}

func (s *Service) SetCharacterRepository(repo character.Repository) {
	s.charRepo = repo
}

func (s *Service) SetItemRepository(repo domainitem.Repository) {
	s.itemRepo = repo
}

func (s *Service) SetGameDataManager(mgr *gamedata.Manager) {
	s.gameDataManager = mgr
}

func (s *Service) SetFeatureBonusProvider(provider FeatureBonusProvider) {
	s.featureBonusProvider = provider
}

func (s *Service) SetSoulProvider(provider PetSoulProvider) {
	s.soulProvider = provider
}

func (s *Service) GetPetList(ctx context.Context, charID int64) ([]*domainpet.Pet, error) {
	pets, err := s.petRepo.FindByCharacterID(ctx, charID)
	if err != nil {
		return nil, err
	}

	for _, p := range pets {
		s.enrichPet(ctx, p)
	}

	return pets, nil
}

func (s *Service) GetPetDetail(ctx context.Context, charID int64, petID int64) (*domainpet.Pet, error) {
	return s.getPetAndValidate(ctx, charID, petID)
}

func (s *Service) ViewPet(ctx context.Context, petID int64) (*domainpet.Pet, error) {
	p, err := s.petRepo.FindByID(ctx, petID)
	if err != nil {
		return nil, err
	}
	if p == nil {
		return nil, pkgerrors.ErrNotFound
	}
	shown := *p
	s.enrichPet(ctx, &shown)
	return &shown, nil
}

func (s *Service) GetFollowingPet(ctx context.Context, charID int64) (*domainpet.Pet, error) {
	p, err := s.petRepo.FindFollowingPet(ctx, charID)
	if err != nil || p == nil {
		return p, err
	}

	shown := *p
	s.enrichPet(ctx, &shown)
	return &shown, nil
}

func (s *Service) GetActivePet(ctx context.Context, charID int64) (*domainpet.Pet, error) {
	pets, err := s.petRepo.FindByCharacterID(ctx, charID)
	if err != nil {
		return nil, err
	}

	var followingPet *domainpet.Pet
	for _, candidate := range pets {
		if candidate == nil {
			continue
		}
		if candidate.ClientState() == int(domainpet.PetStateBattle) {
			s.enrichPet(ctx, candidate)
			return candidate, nil
		}
		if candidate.IsFollowing && followingPet == nil {
			followingPet = candidate
		}
	}

	if followingPet != nil {
		s.enrichPet(ctx, followingPet)
	}

	return followingPet, nil
}

func (s *Service) GetActivePetForRecovery(ctx context.Context, charID int64) (*domainpet.Pet, error) {
	pets, err := s.petRepo.FindByCharacterID(ctx, charID)
	if err != nil {
		return nil, err
	}

	var followingPet *domainpet.Pet
	for _, candidate := range pets {
		if candidate == nil {
			continue
		}
		if candidate.ClientState() == int(domainpet.PetStateBattle) {
			return s.enrichPetPreservingVitals(ctx, candidate), nil
		}
		if candidate.IsFollowing && followingPet == nil {
			followingPet = candidate
		}
	}

	if followingPet != nil {
		return s.enrichPetPreservingVitals(ctx, followingPet), nil
	}

	return nil, nil
}

func (s *Service) Save(ctx context.Context, pet *domainpet.Pet) error {
	if pet == nil {
		return nil
	}
	return s.petRepo.Save(ctx, pet)
}

func (s *Service) StartFollow(ctx context.Context, charID int64, petID int64) (*domainpet.Pet, error) {
	p, err := s.getPetAndValidate(ctx, charID, petID)
	if err != nil {
		return nil, err
	}

	if err := s.petRepo.ClearFollowing(ctx, charID); err != nil {
		return nil, err
	}

	if err := s.petRepo.UpdateFollowState(ctx, petID, true); err != nil {
		return nil, err
	}

	p.IsFollowing = true

	s.logger.Info("Pet started following",
		zap.Int64("character_id", charID),
		zap.Int64("pet_id", petID),
		zap.String("pet_name", p.Name))

	return p, nil
}

func (s *Service) CancelFollow(ctx context.Context, charID int64, petID int64) error {
	_, err := s.getPetAndValidate(ctx, charID, petID)
	if err != nil {
		return err
	}

	if err := s.petRepo.UpdateFollowState(ctx, petID, false); err != nil {
		return err
	}

	s.logger.Info("Pet stopped following",
		zap.Int64("character_id", charID),
		zap.Int64("pet_id", petID))

	return nil
}

func (s *Service) ChangeState(ctx context.Context, charID int64, petID int64, newState int) (*domainpet.Pet, error) {
	p, err := s.getPetAndValidate(ctx, charID, petID)
	if err != nil {
		return nil, err
	}

	switch newState {
	case int(domainpet.PetStateBattle):
		if p.Life <= 0 {
			return nil, pkgerrors.ErrPetDead
		}
		if err := s.CheckSummonLevel(ctx, p); err != nil {
			return nil, err
		}
		pets, err := s.petRepo.FindByCharacterID(ctx, charID)
		if err != nil {
			return nil, err
		}

		for _, candidate := range pets {
			if candidate == nil || candidate.ID == petID {
				continue
			}
			if candidate.ClientState() != int(domainpet.PetStateBattle) {
				continue
			}

			candidate.SetClientState(int(domainpet.PetStateRest))
			if err := s.petRepo.Save(ctx, candidate); err != nil {
				return nil, err
			}
		}

		p.SetBinded(true)
	case int(domainpet.PetStateFollowing):
		pets, err := s.petRepo.FindByCharacterID(ctx, charID)
		if err != nil {
			return nil, err
		}

		for _, candidate := range pets {
			if candidate == nil || candidate.ID == petID {
				continue
			}
			if candidate.ClientState() != int(domainpet.PetStateFollowing) {
				continue
			}

			candidate.SetClientState(int(domainpet.PetStateRest))
			if err := s.petRepo.Save(ctx, candidate); err != nil {
				return nil, err
			}
		}
	case int(domainpet.PetStateRest):
	default:
		return nil, pkgerrors.ErrInvalidInput
	}

	p.SetClientState(newState)
	if err := s.petRepo.Save(ctx, p); err != nil {
		return nil, err
	}

	s.logger.Info("Pet state changed",
		zap.Int64("character_id", charID),
		zap.Int64("pet_id", petID),
		zap.Int("state", newState))

	return p, nil
}

func (s *Service) ChangeName(ctx context.Context, charID int64, petID int64, newName string) (*domainpet.Pet, error) {
	if length := utf8.RuneCountInString(newName); length < 1 || length > maxPetNameLength {
		return nil, pkgerrors.ErrInvalidInput
	}

	p, err := s.getPetAndValidate(ctx, charID, petID)
	if err != nil {
		return nil, err
	}

	p.Name = newName
	if err := s.petRepo.Save(ctx, p); err != nil {
		return nil, err
	}

	s.logger.Info("Pet name changed",
		zap.Int64("character_id", charID),
		zap.Int64("pet_id", petID),
		zap.String("new_name", newName))

	return p, nil
}

func (s *Service) BeginMounting(ctx context.Context, charID int64, petID int64) (*domainpet.Pet, error) {
	p, err := s.getPetAndValidate(ctx, charID, petID)
	if err != nil {
		return nil, err
	}

	p.IsMounting = true
	p.IsFollowing = false

	if err := s.petRepo.Save(ctx, p); err != nil {
		return nil, err
	}

	s.logger.Info("Pet mounting started",
		zap.Int64("character_id", charID),
		zap.Int64("pet_id", petID))

	return p, nil
}

func (s *Service) GainExperience(ctx context.Context, charID int64, petID int64, amount int64) (*domainpet.Pet, bool, error) {
	p, err := s.getPetAndValidate(ctx, charID, petID)
	if err != nil {
		return nil, false, err
	}

	leveledUp := s.GrowPet(ctx, p, amount)

	if err := s.petRepo.Save(ctx, p); err != nil {
		return nil, false, err
	}

	if leveledUp {
		s.logger.Info("Pet leveled up",
			zap.Int64("character_id", charID),
			zap.Int64("pet_id", petID),
			zap.Int("new_level", p.Level))
	}

	return p, leveledUp, nil
}

func (s *Service) DeletePet(ctx context.Context, charID int64, petID int64) error {
	p, err := s.getPetAndValidate(ctx, charID, petID)
	if err != nil {
		return err
	}

	if p.HasSouls() {
		return ErrPetHasSouls
	}

	if err := s.movePetEquipmentToBag(ctx, p); err != nil {
		return err
	}

	if err := s.petRepo.Delete(ctx, petID); err != nil {
		return err
	}

	s.leaveGuards(ctx, charID, petID)

	s.logger.Info("Pet deleted",
		zap.Int64("character_id", charID),
		zap.Int64("pet_id", petID))

	return nil
}

func (s *Service) OpenPetSlot(ctx context.Context, charID int64) (int, int, string, int64, error) {
	if s.charRepo == nil {
		return 0, 0, "", 0, pkgerrors.ErrSystemError
	}

	char, err := s.charRepo.FindByID(ctx, charID)
	if err != nil {
		return 0, 0, "", 0, err
	}
	if char == nil {
		return 0, 0, "", 0, pkgerrors.ErrNotFound
	}
	char.NormalizeSlotFields()

	currentSlots := char.PetMaxNum
	if currentSlots > domainpet.MaxPets {
		currentSlots = domainpet.MaxPets
	}
	if currentSlots >= domainpet.MaxPets {
		return domainpet.MaxPets, 0, "", 0, pkgerrors.ErrInventoryFull
	}

	cost := s.petSlotOpenCost()
	currencyType, remaining, err := consumePetSlotCurrency(char, cost)

	if err != nil {
		return currentSlots, 0, "", 0, err
	}

	char.PetMaxNum = currentSlots + 1
	char.PetSlots = char.PetMaxNum
	char.NormalizeSlotFields()

	if err := s.charRepo.Update(ctx, char); err != nil {
		return char.PetMaxNum, 0, "", 0, err
	}

	s.logger.Info("Pet slot opened",
		zap.Int64("character_id", charID),
		zap.Int("new_slots", char.PetMaxNum),
		zap.String("currency_type", currencyType),
		zap.Int("cost", cost))

	return char.PetMaxNum, cost, currencyType, remaining, nil
}

func (s *Service) HasEmptyPetSlot(ctx context.Context, charID int64) (bool, error) {
	if s.charRepo == nil {
		// Fallback if repo not set
		return true, nil
	}

	char, err := s.charRepo.FindByID(ctx, charID)
	if err != nil {
		return false, err
	}
	char.NormalizeSlotFields()

	count, err := s.petRepo.Count(ctx, charID)
	if err != nil {
		return false, err
	}

	return count < char.PetMaxNum, nil
}

func (s *Service) GetPetSlotCount(ctx context.Context, charID int64) (int, error) {
	if s.charRepo == nil {
		return 0, pkgerrors.ErrSystemError
	}

	char, err := s.charRepo.FindByID(ctx, charID)
	if err != nil {
		return 0, err
	}
	char.NormalizeSlotFields()

	return char.PetMaxNum, nil
}

func (s *Service) petSlotOpenCost() int {
	if s.gameDataManager != nil {
		if template := s.gameDataManager.GetItem(petSlotOpenItemID); template != nil && template.Gold > 0 {
			return int(template.Gold)
		}
	}
	return defaultPetSlotOpenCost
}

func consumePetSlotCurrency(char *character.Character, cost int) (string, int64, error) {
	c := int64(cost)
	if char.GoldBind >= c {
		char.GoldBind -= c
		return currencyGoldBind, char.GoldBind, nil
	}
	if char.Gold >= c {
		char.Gold -= c
		return currencyGold, char.Gold, nil
	}
	return "", 0, pkgerrors.ErrInsufficientFunds
}

func (s *Service) getPetAndValidate(ctx context.Context, charID int64, petID int64) (*domainpet.Pet, error) {
	p, err := s.petRepo.FindByID(ctx, petID)
	if err != nil {
		return nil, err
	}

	if p.CharacterID != charID {
		return nil, pkgerrors.ErrNotFound
	}

	s.enrichPet(ctx, p)
	return p, nil
}

func (s *Service) enrichPet(ctx context.Context, p *domainpet.Pet) {
	s.enrichPetFor(ctx, p, false)
}

func (s *Service) enrichPetFor(ctx context.Context, p *domainpet.Pet, againstPets bool) {
	if p == nil {
		return
	}

	if s.soulProvider != nil {
		souls := s.soulProvider.PetSoulInfo(ctx, p.ID)
		souls["openNum"] = domainpet.OpenSoulSlots(p.Level)
		p.SoulInfo = souls
	}

	if s.gameDataManager == nil {
		ensurePetSkillSlots(p)
		p.SetSkillBonuses(domainpet.NewSkillStatBonuses())
		p.SetEquipmentBonuses(domainpet.NewEquipmentStatBonuses())
		p.RecalculateStats()
		return
	}

	template := s.gameDataManager.GetCreature(int(p.TemplateID))
	if template != nil {
		p.SetCreatureData(template)
	}
	ensurePetSkillSlots(p)
	s.syncPetEquipmentBonuses(ctx, p)
	s.syncPetSkillBonuses(p)
	p.SetSkillBonuses(mergePetSkillBonuses(pSkillBonuses(p), s.petGuardBonuses(ctx, p)))
	if s.featureBonusProvider != nil {
		equipmentBonuses, skillBonuses := s.featureBonusProvider.AggregatePetBonuses(ctx, p.ID)
		p.SetEquipmentBonuses(mergePetEquipmentBonuses(pEquipmentBonuses(p), equipmentBonuses))
		p.SetSkillBonuses(mergePetSkillBonuses(pSkillBonuses(p), skillBonuses))
		if p.ClientState() == int(domainpet.PetStateBattle) {
			p.SetSkillBonuses(mergePetSkillBonuses(pSkillBonuses(p), s.featureBonusProvider.HandbookBonuses(ctx, p.CharacterID)))
			p.SetSkillBonuses(mergePetSkillBonuses(pSkillBonuses(p), s.featureBonusProvider.TalentBonuses(ctx, p.CharacterID)))
			p.SetSkillBonuses(mergePetSkillBonuses(pSkillBonuses(p), s.featureBonusProvider.RealSoulBonuses(ctx, p.CharacterID)))
			p.SetSkillBonuses(mergePetSkillBonuses(pSkillBonuses(p), s.featureBonusProvider.MedalBonuses(ctx, p.CharacterID)))
			p.SetSkillBonuses(mergePetSkillBonuses(pSkillBonuses(p), s.featureBonusProvider.PracticeBonuses(ctx, p.CharacterID)))
			p.SetSkillBonuses(mergePetSkillBonuses(pSkillBonuses(p), s.ownerPassiveBonuses(ctx, p.CharacterID)))
			if !againstPets {
				p.SetSkillBonuses(mergePetSkillBonuses(pSkillBonuses(p), s.featureBonusProvider.SoulTrainingBonuses(ctx, p.CharacterID)))
			}
			if _, evolved := p.Feather(); evolved {
				p.SetSkillBonuses(mergePetSkillBonuses(pSkillBonuses(p), s.featureBonusProvider.ContractBonuses(ctx, p.CharacterID)))
			}
			if s.runeBonusProvider != nil {
				p.SetSkillBonuses(mergePetSkillBonuses(pSkillBonuses(p), s.runeBonusProvider.PetRuneBonuses(ctx, p.CharacterID)))
			}
		}
	}
	p.SetSkillBonuses(mergePetSkillBonuses(pSkillBonuses(p), s.foodBonuses(ctx, p)))
	p.RecalculateStats()
}

func (s *Service) enrichPetPreservingVitals(ctx context.Context, p *domainpet.Pet) *domainpet.Pet {
	if p == nil {
		return nil
	}

	currentHP := p.CurrentHP
	currentMP := p.CurrentMP
	s.enrichPet(ctx, p)
	p.CurrentHP = currentHP
	p.CurrentMP = currentMP
	return p
}

func mergePetEquipmentBonuses(base, extra domainpet.EquipmentStatBonuses) domainpet.EquipmentStatBonuses {
	merged := domainpet.NewEquipmentStatBonuses()
	for propType, value := range base.Flat {
		merged.AddFlat(propType, value)
	}
	for propType, value := range base.Percent {
		merged.AddPercent(propType, value)
	}
	for propType, value := range base.Float {
		merged.AddFloat(propType, value)
	}
	for propType, value := range extra.Flat {
		merged.AddFlat(propType, value)
	}
	for propType, value := range extra.Percent {
		merged.AddPercent(propType, value)
	}
	for propType, value := range extra.Float {
		merged.AddFloat(propType, value)
	}
	return merged
}

func mergePetSkillBonuses(base, extra domainpet.SkillStatBonuses) domainpet.SkillStatBonuses {
	merged := domainpet.NewSkillStatBonuses()
	merged.Shift = max(base.Shift, extra.Shift)
	merged.SpellPerSpirit = base.SpellPerSpirit + extra.SpellPerSpirit
	for _, growth := range []map[int]float64{base.Growth, extra.Growth} {
		for propType, value := range growth {
			merged.AddGrowth(propType, value)
		}
	}
	for propType, value := range base.Direct {
		merged.AddDirect(propType, value)
	}
	for propType, value := range base.Scaled {
		merged.AddScaled(propType, value)
	}
	for propType, value := range extra.Direct {
		merged.AddDirect(propType, value)
	}
	for propType, value := range extra.Scaled {
		merged.AddScaled(propType, value)
	}
	for _, named := range []map[string]float64{base.Named, extra.Named} {
		for property, value := range named {
			merged.AddNamed(property, value)
		}
	}
	return merged
}

func pEquipmentBonuses(p *domainpet.Pet) domainpet.EquipmentStatBonuses {
	if p == nil {
		return domainpet.NewEquipmentStatBonuses()
	}
	return p.EquipmentBonuses()
}

func pSkillBonuses(p *domainpet.Pet) domainpet.SkillStatBonuses {
	if p == nil {
		return domainpet.NewSkillStatBonuses()
	}
	return p.SkillBonuses()
}
