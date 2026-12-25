// How each kind of reward of a bag reaches the character: pets, items, equipment, titles, skills, buffs, points, medals.
package item

import (
	"context"
	"fmt"
	"time"

	appbuff "mcgame-server/internal/application/buff"
	domainbuff "mcgame-server/internal/domain/buff"
	"mcgame-server/internal/domain/character"
	domainitem "mcgame-server/internal/domain/item"
	domainpet "mcgame-server/internal/domain/pet"
	pkgerrors "mcgame-server/pkg/errors"
)

func (h *awardEffectHandler) grantPetAward(ctx context.Context, charID int64, templateID int, count int, quality float64) ([]*domainpet.Pet, error) {
	if h.itemService == nil || h.itemService.petService == nil {
		return nil, pkgerrors.ErrCannotUseItem
	}

	templateIDs := make([]int, count)
	for i := range templateIDs {
		templateIDs[i] = templateID
	}

	if quality > 0 {
		if awardPetService, ok := h.itemService.petService.(petAwardQualityContractService); ok {
			return awardPetService.ContractPetsWithAwardQuality(ctx, charID, templateIDs, quality)
		}

		scaledQuality := int(quality*10 + 0.5)
		if scaledQuality > 0 {
			return h.itemService.petService.ContractPetsWithQuality(ctx, charID, templateIDs, scaledQuality)
		}
	}

	return h.itemService.petService.ContractPets(ctx, charID, templateIDs)
}

func (h *awardEffectHandler) grantItemAward(ctx context.Context, charID int64, award resolvedItemAward, bound bool) ([]*GrantedItemResult, error) {
	if h.itemService == nil {
		return nil, nil
	}
	if award.AwardType == gearTableType {
		return h.grantEquipmentAward(ctx, charID, award, bound)
	}
	added, err := h.itemService.AddItemWithBindAndColor(ctx, charID, award.AwardID, domainitem.ItemTypeConsumable, award.Count, bound, award.colorCode())
	if err != nil {
		return nil, err
	}
	return []*GrantedItemResult{{TemplateID: award.AwardID, Count: award.Count, IsBound: bound, Item: added}}, nil
}

func (h *awardEffectHandler) grantEquipmentAward(ctx context.Context, charID int64, award resolvedItemAward, bound bool) ([]*GrantedItemResult, error) {
	results := make([]*GrantedItemResult, 0, award.Count)
	for range award.Count {
		added, err := h.itemService.AddItemWithBindAndColor(ctx, charID, award.AwardID, domainitem.ItemTypeEquipment, 1, bound, award.colorCode())
		if err != nil {
			return results, err
		}
		granted := &GrantedItemResult{TemplateID: award.AwardID, Count: 1, IsBound: bound, Item: added}
		results = append(results, granted)
		if award.ItemQuality <= 0 && award.PreNameType <= 0 {
			continue
		}
		dressed, err := h.itemService.ApplyEquipmentAwardAttributes(ctx, added.ID, award.ItemQuality, award.PreNameType)
		if err != nil {
			return results, err
		}
		granted.Item = dressed
	}
	return results, nil
}

func normalizeAwardQuality(quality int) int {
	if quality < 0 {
		return 0
	}
	if quality > domainitem.BestQuality+domainitem.QualitiesPerColor {
		return domainitem.BestQuality + domainitem.QualitiesPerColor
	}
	return quality
}

func normalizePetAwardQuality(quality float64) float64 {
	if quality <= 0 {
		return 0
	}
	return quality
}

func (h *awardEffectHandler) grantTitleAward(ctx context.Context, charID int64, titleID int) (*GrantedTitleResult, error) {
	if h.itemService == nil || h.itemService.titleService == nil {
		return nil, fmt.Errorf("title service not available")
	}

	result, err := h.itemService.titleService.GrantTitle(ctx, charID, titleID)
	if err != nil {
		return nil, err
	}

	return &GrantedTitleResult{
		TitleID:       result.TitleID,
		Titles:        result.Titles,
		SpecialTitles: result.SpecialTitles,
		IsSpecial:     result.IsSpecial,
		Added:         result.Added,
	}, nil
}

func (h *awardEffectHandler) grantSkillAward(ctx context.Context, charID int64, skillID int) (int, bool, error) {
	if h.itemService == nil || h.itemService.skillService == nil {
		return 0, false, fmt.Errorf("skill service not available")
	}

	hasSkill, err := h.itemService.skillService.HasSkill(ctx, charID, skillID)
	if err != nil {
		return 0, false, err
	}

	learned, err := h.itemService.skillService.LearnSkill(ctx, charID, skillID)
	if err != nil {
		return 0, false, err
	}
	if learned == nil {
		return 0, false, nil
	}

	return learned.SkillID, !hasSkill, nil
}

func (h *awardEffectHandler) grantBuffAward(ctx context.Context, charID int64, buffID int, count int, payload map[string]interface{}) (*domainbuff.Buff, error) {
	if h.itemService == nil || h.itemService.buffService == nil {
		return nil, fmt.Errorf("buff service not available")
	}

	durationSeconds := count
	if override, ok := awardPayloadInt(payload, "durationSeconds"); ok {
		durationSeconds = override
	}
	if durationSeconds < 0 {
		durationSeconds = 0
	}

	buffType := domainbuff.TypeTimed
	if durationSeconds <= 0 {
		buffType = domainbuff.TypePermanent
	}
	if override, ok := awardPayloadInt(payload, "buffType"); ok && override > 0 {
		buffType = override
	}

	stackCount := 1
	if override, ok := awardPayloadInt(payload, "stackCount"); ok && override > 0 {
		stackCount = override
	}

	request := appbuff.AddRequest{
		BuffID:      buffID,
		BuffType:    buffType,
		Source:      awardPayloadString(payload, "source", "item_award"),
		StackCount:  stackCount,
		BattlesLeft: awardPayloadOptionalInt(payload, "battlesLeft"),
		RoundsLeft:  awardPayloadOptionalInt(payload, "roundsLeft"),
	}
	if durationSeconds > 0 {
		request.Duration = time.Duration(durationSeconds) * time.Second
	}

	return h.itemService.buffService.AddOrRefresh(ctx, charID, request)
}

func (h *awardEffectHandler) grantGameCurrencyAward(char *character.Character, currencyType int, amount int) error {
	if char == nil {
		return fmt.Errorf("character not available")
	}
	return char.AddCurrency(currencyType, amount)
}

func (h *awardEffectHandler) grantMedalAward(ctx context.Context, charID int64, tid, count int) (bool, int, int, error) {
	if h.itemService == nil || h.itemService.medalGranter == nil {
		return false, 0, 0, nil
	}
	if h.gameData == nil || h.gameData.GetMedal(tid) == nil {
		return false, 0, 0, nil
	}
	slot, total, err := h.itemService.medalGranter.AddMedalToBag(ctx, charID, tid, count)
	if err != nil {
		return false, 0, 0, err
	}
	return true, slot, total, nil
}

func awardPayloadInt(payload map[string]interface{}, key string) (int, bool) {
	if payload == nil {
		return 0, false
	}
	value, ok := payload[key]
	if !ok {
		return 0, false
	}

	switch typed := value.(type) {
	case float64:
		return int(typed), true
	case int:
		return typed, true
	case int32:
		return int(typed), true
	case int64:
		return int(typed), true
	default:
		return 0, false
	}
}

func awardPayloadOptionalInt(payload map[string]interface{}, key string) *int {
	value, ok := awardPayloadInt(payload, key)
	if !ok {
		return nil
	}
	result := value
	return &result
}

func awardPayloadString(payload map[string]interface{}, key string, fallback string) string {
	if payload == nil {
		return fallback
	}
	value, ok := payload[key]
	if !ok {
		return fallback
	}
	text, ok := value.(string)
	if !ok || text == "" {
		return fallback
	}
	return text
}
