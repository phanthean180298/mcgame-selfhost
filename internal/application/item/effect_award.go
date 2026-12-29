// Open-sourced by BaoLT

// Opens a bag by its rows in data.bag_contents. Rows marked "guaranteed" are all given, one of the others is
// drawn by weight, and rows marked "choice" are offered to the player instead. What comes out is locked when the bag
// is. "color" in the payload sets the exact colour. Room is checked before anything is given; when a later row still
// fails, what was already given stays and the bag is used up, so a repeat cannot give it twice.
package item

import (
	"context"
	"errors"
	"fmt"
	"math"

	"go.uber.org/zap"

	"mcgame-server/internal/domain/character"
	domainitem "mcgame-server/internal/domain/item"
	domainpet "mcgame-server/internal/domain/pet"
	"mcgame-server/internal/gamedata"
	"mcgame-server/internal/gamedata/models"
	pkgerrors "mcgame-server/pkg/errors"
)

func currencyName(currencyType int) string {
	switch currencyType {
	case 0:
		return "bạc"
	case 1:
		return "vàng"
	case 2:
		return "danh vọng"
	default:
		return "tiền"
	}
}

type awardEffectHandler struct {
	gameData    *gamedata.Manager
	itemService *Service
}

type petAwardQualityContractService interface {
	ContractPetsWithAwardQuality(ctx context.Context, charID int64, templateIDs []int, quality float64) ([]*domainpet.Pet, error)
}

type petCapacityChecker interface {
	HasPetCapacity(ctx context.Context, charID int64, incomingPets int) (bool, error)
}

type MedalGranter interface {
	AddMedalToBag(ctx context.Context, charID int64, tid, count int) (slot int, total int, err error)
}

const awardTypeMedal = 36

type resolvedItemAward struct {
	AwardID     int
	AwardType   int
	Count       int
	ItemQuality int
	PetQuality  float64
	PreNameType int
	Payload     map[string]interface{}
	Color       int
}

func (a resolvedItemAward) colorCode() int {
	if a.Color > 0 {
		return a.Color
	}
	if a.ItemQuality <= 0 {
		return 0
	}
	if a.AwardType == gearTableType {
		return domainitem.EquipmentColorCodeFromQuality(a.ItemQuality)
	}
	return domainitem.ColorFromQuality(a.ItemQuality)
}

func (h *awardEffectHandler) CanHandle(tpl *models.ItemTemplateTemplate) bool {
	if tpl == nil || h.gameData == nil {
		return false
	}
	awards := h.gameData.GetItemAwardsByItemID(int(tpl.ID))
	return len(awards) > 0
}

func (h *awardEffectHandler) Apply(ctx context.Context, uctx *UseContext, char *character.Character,
	it *domainitem.Item, tpl *models.ItemTemplateTemplate) (*ItemEffectResult, error) {

	result := NewEffectResult()

	awards := h.gameData.GetItemAwardsByItemID(int(tpl.ID))
	if len(awards) == 0 {
		return result, nil
	}

	if box := choicesOf(awards); box != nil {
		result.ConsumeItem = false
		result.GiftBox = box
		return result, nil
	}

	bound := it != nil && it.IsBound
	selectedAwards := h.resolveAwards(int(tpl.ID), awards)
	if len(selectedAwards) == 0 {
		return nil, pkgerrors.ErrCannotUseItem
	}
	if err := h.ensureAwardCapacity(ctx, char.ID, selectedAwards, bound); err != nil {
		return nil, err
	}

	for i, award := range selectedAwards {
		if err := h.grant(ctx, char, award, bound, result); err != nil {
			if i == 0 && len(result.GrantedItems) == 0 {
				return nil, err
			}
			h.logStopped(char.ID, int(tpl.ID), award, err)
			break
		}
	}

	if result.Message == "" && (len(result.GrantedItems) > 0 || len(result.Pets) > 0) {
		result.Message = fmt.Sprintf("Đã mở %s.", tpl.Name)
	}

	return result, nil
}

func (h *awardEffectHandler) logStopped(charID int64, bag int, award resolvedItemAward, err error) {
	if h.itemService == nil || h.itemService.logger == nil {
		return
	}
	h.itemService.logger.Error("bag opened only in part",
		zap.Int64("character_id", charID), zap.Int("bag", bag), zap.Int("award_id", award.AwardID), zap.Error(err))
}

func choicesOf(awards []*models.ItemAwardTemplate) *GiftBoxData {
	var box *GiftBoxData
	for _, award := range awards {
		if award == nil || !award.IsChoice() {
			continue
		}
		if box == nil {
			box = &GiftBoxData{GetNum: 1}
		}
		choice := &GiftBoxChoice{TableType: int(award.Type), ID: int(award.AwardID), StackNum: max(1, int(award.Count)), Quality: int(award.Quality)}
		if choice.TableType == petTableType {
			choice.Quality, choice.PetQuality = int(math.Round(award.Quality*10)), award.Quality
		}
		box.Choices = append(box.Choices, choice)
	}
	return box
}

func (h *awardEffectHandler) grant(ctx context.Context, char *character.Character, award resolvedItemAward, bound bool, result *ItemEffectResult) error {
	switch award.AwardType {
	case 12:
		pets, err := h.grantPetAward(ctx, char.ID, award.AwardID, award.Count, award.PetQuality)
		if err != nil {
			return err
		}
		result.Pets = append(result.Pets, pets...)
	case 30:
		descriptor, ok := character.BasicCurrencyDescriptor(award.AwardID)
		if !ok {
			return fmt.Errorf("unsupported basic currency id: %d", award.AwardID)
		}
		newTotal, applied := char.AddBasicCurrency(award.AwardID, int64(award.Count))
		if !applied {
			return fmt.Errorf("failed to add basic currency %d", award.AwardID)
		}
		result.GrantedCurrencies = append(result.GrantedCurrencies, GrantedCurrencyResult{
			ClientKey: descriptor.ClientKey,
			Delta:     int64(award.Count),
			Total:     float64(newTotal),
			Label:     descriptor.Label,
		})
		result.RefreshCharacterView = true
	case 31:
		result.LeveledUp = char.GainExperience(int64(award.Count)) || result.LeveledUp
		result.ExpGained += int64(award.Count)
		result.RefreshCharacterView = true
		if result.Message == "" {
			result.Message = fmt.Sprintf("Nhận được %d kinh nghiệm.", award.Count)
		}
	case 32:
		buff, err := h.grantBuffAward(ctx, char.ID, award.AwardID, award.Count, award.Payload)
		if err != nil {
			return err
		}
		if buff != nil {
			result.GrantedBuffs = append(result.GrantedBuffs, buff)
			result.RefreshCharacterView = true
		}
		if result.Message == "" {
			result.Message = fmt.Sprintf("Đã áp dụng hiệu ứng %d.", award.AwardID)
		}
	case 33:
		titleGrant, err := h.grantTitleAward(ctx, char.ID, award.AwardID)
		if err != nil {
			return err
		}
		if titleGrant != nil && titleGrant.Added {
			result.GrantedTitles = append(result.GrantedTitles, *titleGrant)
			if result.Message == "" {
				titleName := fmt.Sprintf("danh hiệu %d", award.AwardID)
				if h.gameData != nil {
					if tpl := h.gameData.GetTitle(award.AwardID); tpl != nil && tpl.N != "" {
						titleName = tpl.N
					}
				}
				result.Message = fmt.Sprintf("Nhận được %s.", titleName)
			}
		}
	case 34:
		skillID, added, err := h.grantSkillAward(ctx, char.ID, award.AwardID)
		if err != nil {
			return err
		}
		if added {
			result.GrantedSkillIDs = append(result.GrantedSkillIDs, skillID)
			if result.Message == "" {
				skillName := fmt.Sprintf("kỹ năng %d", award.AwardID)
				if h.gameData != nil {
					if tpl := h.gameData.GetSkill(award.AwardID); tpl != nil && tpl.Name != "" {
						skillName = tpl.Name
					}
				}
				result.Message = fmt.Sprintf("Học được %s.", skillName)
			}
		}
	case 35:
		descriptor, ok := character.GameCurrencyDescriptor(award.AwardID)
		if !ok {
			return fmt.Errorf("unsupported game currency id: %d", award.AwardID)
		}
		if err := h.grantGameCurrencyAward(char, award.AwardID, award.Count); err != nil {
			return err
		}
		newTotal, _ := char.GetGameCurrencyTotal(award.AwardID)
		result.GrantedCurrencies = append(result.GrantedCurrencies, GrantedCurrencyResult{
			ClientKey: descriptor.ClientKey,
			Delta:     int64(award.Count),
			Total:     float64(newTotal),
			Label:     descriptor.Label,
		})
		result.RefreshCharacterView = true
	case awardTypeMedal:
		granted, slot, total, err := h.grantMedalAward(ctx, char.ID, award.AwardID, award.Count)
		if err != nil {
			return err
		}
		if granted {
			result.GrantedMedals = append(result.GrantedMedals, GrantedMedalResult{Slot: slot, TemplateID: award.AwardID, Count: total})
			result.RefreshCharacterView = true
			if result.Message == "" {
				result.Message = "Nhận được Ấn Chương."
			}
		}
	default:
		grantedItems, err := h.grantItemAward(ctx, char.ID, award, bound)
		result.GrantedItems = append(result.GrantedItems, grantedItems...)
		if err != nil {
			return err
		}
	}
	return nil
}

func (h *awardEffectHandler) resolveAwards(itemID int, awards []*models.ItemAwardTemplate) []resolvedItemAward {
	var rng func(minValue, maxValue int) int
	var log *zap.Logger
	if h.itemService != nil {
		rng = h.itemService.randomIntInclusive
		log = h.itemService.logger
	}
	chosen := newAwardPicker(rng, log).Pick(itemID, awards)

	selectedAwards := make([]resolvedItemAward, 0, len(chosen))
	for _, award := range chosen {
		count := int(award.Count)
		if count <= 0 {
			count = 1
		}

		selectedAwards = append(selectedAwards, resolvedItemAward{
			AwardID:     int(award.AwardID),
			AwardType:   int(award.Type),
			Count:       count,
			ItemQuality: normalizeAwardQuality(int(award.Quality)),
			PetQuality:  normalizePetAwardQuality(award.Quality),
			PreNameType: domainitem.NormalizeEquipmentPrefixType(int(award.PreNameType)),
			Payload:     award.Payload,
			Color:       award.Color(),
		})
	}

	return selectedAwards
}

func (h *awardEffectHandler) ensureAwardCapacity(ctx context.Context, charID int64, awards []resolvedItemAward, bound bool) error {
	if h.itemService == nil {
		return nil
	}

	petCount := 0
	bagRewards := make([]bagRewardSpec, 0)
	for _, award := range awards {
		switch award.AwardType {
		case 12:
			petCount += award.Count
		case 30, 31, 32, 33, 34, 35, awardTypeMedal:
			continue
		default:
			itemType := domainitem.ItemTypeConsumable
			if award.AwardType == gearTableType {
				itemType = domainitem.ItemTypeEquipment
			}
			bagRewards = append(bagRewards, bagRewardSpec{
				TemplateID: award.AwardID, ItemType: itemType, Count: award.Count, IsBound: bound, ColorCode: award.colorCode(),
			})
		}
	}

	if petCount > 0 && h.itemService.petService != nil {
		if checker, ok := h.itemService.petService.(petCapacityChecker); ok {
			hasCapacity, err := checker.HasPetCapacity(ctx, charID, petCount)
			if err != nil {
				return err
			}
			if !hasCapacity {
				return errors.Join(noPetRoom, pkgerrors.ErrInventoryFull)
			}
		}
	}

	return h.itemService.ensureBagCapacityForRewards(ctx, charID, bagRewards)
}
