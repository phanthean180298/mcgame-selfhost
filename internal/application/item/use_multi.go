// Open-sourced by BaoLT

// Repeated use of one stack: runs the item effect once per unit and merges what
// each use granted. A failure after the first unit stops the run, so only the
// units that took effect are consumed. Choice boxes need the player to pick, so
// they cannot be opened in bulk.
package item

import (
	"context"
	"slices"

	"mcgame-server/internal/domain/character"
	"mcgame-server/internal/domain/item"
	domainpet "mcgame-server/internal/domain/pet"
	"mcgame-server/internal/gamedata/models"
	pkgerrors "mcgame-server/pkg/errors"
)

func (s *Service) applyRepeated(ctx context.Context, uctx *UseContext, char *character.Character, it *item.Item, tpl *models.ItemTemplateTemplate, count int) (*ItemEffectResult, int, error) {
	merged := NewEffectResult()
	if tpl == nil {
		return nil, 0, pkgerrors.ErrCannotUseItem
	}
	if char.Level < int(tpl.ReqLevel) && !isPetMedicine(int(tpl.ID)) {
		return nil, 0, pkgerrors.ErrInsufficientLevel
	}
	uctx.EffectiveMaxHP, uctx.EffectiveMaxMP = s.EffectiveMax(ctx, char)
	for used := 0; used < count; used++ {
		step, err := s.applyItemEffect(ctx, uctx, char, it, tpl)
		if err == nil && step.GiftBox != nil {
			err = pkgerrors.ErrCannotUseItem
		}
		if err != nil {
			if used == 0 {
				return nil, 0, err
			}
			return merged, used, nil
		}
		merged.absorb(step)
	}
	return merged, count, nil
}

func (r *ItemEffectResult) absorb(step *ItemEffectResult) {
	r.HPHealed += step.HPHealed
	r.MPRestored += step.MPRestored
	r.GrantedItems = append(r.GrantedItems, step.GrantedItems...)
	r.Pets = append(r.Pets, step.Pets...)
	r.PetsLeveled = r.PetsLeveled || step.PetsLeveled
	for _, pet := range step.UpdatedPets {
		r.UpdatedPets = slices.DeleteFunc(r.UpdatedPets, func(old *domainpet.Pet) bool { return old.ID == pet.ID })
		r.UpdatedPets = append(r.UpdatedPets, pet)
	}
	r.TempBagItems = append(r.TempBagItems, step.TempBagItems...)
	r.GrantedTitles = append(r.GrantedTitles, step.GrantedTitles...)
	r.GrantedSkillIDs = append(r.GrantedSkillIDs, step.GrantedSkillIDs...)
	r.GrantedBuffs = append(r.GrantedBuffs, step.GrantedBuffs...)
	r.GrantedMedals = append(r.GrantedMedals, step.GrantedMedals...)
	r.ClientPushes = append(r.ClientPushes, step.ClientPushes...)
	r.RefreshCharacterView = r.RefreshCharacterView || step.RefreshCharacterView
	r.ExpGained += step.ExpGained
	r.LeveledUp = r.LeveledUp || step.LeveledUp
	for _, grant := range step.GrantedCurrencies {
		r.absorbCurrency(grant)
	}
	if step.Message != "" {
		r.Message = step.Message
	}
}

func (r *ItemEffectResult) absorbCurrency(grant GrantedCurrencyResult) {
	for i := range r.GrantedCurrencies {
		if r.GrantedCurrencies[i].ClientKey == grant.ClientKey {
			r.GrantedCurrencies[i].Delta += grant.Delta
			r.GrantedCurrencies[i].Total = grant.Total
			return
		}
	}
	r.GrantedCurrencies = append(r.GrantedCurrencies, grant)
}
