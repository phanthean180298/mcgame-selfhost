// Open-sourced by BaoLT

// Point items: double-click items whose own text states a fixed amount of a
// point currency. Amounts are copied from the item descriptions. Items whose
// text states no amount (3815, 5343, 2796) are left out on purpose, as are
// merit items, because the server keeps no merit balance.
package item

import (
	"context"
	"fmt"

	"mcgame-server/internal/domain/character"
	domainitem "mcgame-server/internal/domain/item"
	"mcgame-server/internal/gamedata/models"
	pkgerrors "mcgame-server/pkg/errors"
)

const (
	soulExpKey  = "soulExp"
	medalExpKey = "medalExp"
)

type pointGrant struct {
	currency int
	amount   int64
}

var pointItems = map[int]pointGrant{
	2336: {character.CurrencySpirituality, 400000},
	2992: {character.CurrencySpirituality, 20000},
	2993: {character.CurrencySpirituality, 50000},
	2994: {character.CurrencySpirituality, 100000},
	4591: {character.CurrencyPvePoint, 500},
	4592: {character.CurrencyPvePoint, 1500},
	5307: {character.CurrencyPvePoint, 3500},
	4724: {character.CurrencyPvePoint, 100},
	4838: {character.CurrencyNpPoint, 50},
	4054: {character.CurrencyNpPoint, 1000},
	4886: {character.CurrencyPetArena, 20},
	5037: {character.CurrencyPetArena, 200},
	7234: {character.CurrencyPetArena, 50},
	5215: {character.CurrencyRuneExp, 500},
	5216: {character.CurrencyRuneExp, 50},
	5269: {character.CurrencyHeroScore2507, 100},
	5877: {character.CurrencyMonsterHeart, 5000},
	5878: {character.CurrencyMonsterHeart, 3000},
	5879: {character.CurrencyMonsterHeart, 1000},
	6125: {character.CurrencyShowTime, 800},
	6126: {character.CurrencyShowTime, 2520},
	4673: {character.CurrencyStoneSealPoint, 10},
	5256: {character.CurrencyHeiyaoshiPoint, 5},
	5948: {character.CurrencyMagicCrystalRec, 20},
	6769: {character.CurrencyEnergyStone, 100},
	5949: {character.CurrencyMagicCrystalPre, 5},
}

var soulExpItems = map[int]int64{4839: 100}

var medalExpItems = map[int]int{3816: 25, 5114: 125, 5275: 2000}

type MedalExpGranter interface {
	AddExp(ctx context.Context, charID int64, amount int) (total int, err error)
}

type pointEffectHandler struct {
	service *Service
}

func (h *pointEffectHandler) CanHandle(tpl *models.ItemTemplateTemplate) bool {
	if tpl == nil {
		return false
	}
	id := int(tpl.ID)
	return pointItems[id].amount > 0 || soulExpItems[id] > 0 || medalExpItems[id] > 0
}

func (h *pointEffectHandler) Apply(ctx context.Context, uctx *UseContext, char *character.Character, it *domainitem.Item, tpl *models.ItemTemplateTemplate) (*ItemEffectResult, error) {
	id := int(tpl.ID)
	if grant, ok := pointItems[id]; ok {
		return grantPoints(char, grant)
	}
	if amount, ok := soulExpItems[id]; ok {
		char.SoulExp += amount
		return pointResult(soulExpKey, "exp Mệnh Hồn", amount, char.SoulExp), nil
	}
	return h.grantMedalExp(ctx, char.ID, medalExpItems[id])
}

func grantPoints(char *character.Character, grant pointGrant) (*ItemEffectResult, error) {
	accessor, ok := character.LookupGameKVAccessor(grant.currency)
	if !ok {
		return nil, fmt.Errorf("point currency %d has no balance", grant.currency)
	}
	total := accessor.Get(char) + grant.amount
	accessor.Set(char, total)
	label := accessor.Descriptor.Label
	if grant.currency == character.CurrencySpirituality {
		label = "điểm thần tu"
	}
	return pointResult(accessor.Descriptor.ClientKey, label, grant.amount, total), nil
}

func (h *pointEffectHandler) grantMedalExp(ctx context.Context, charID int64, amount int) (*ItemEffectResult, error) {
	if h.service == nil {
		return nil, pkgerrors.ErrCannotUseItem
	}
	granter, ok := h.service.medalGranter.(MedalExpGranter)
	if !ok {
		return nil, pkgerrors.ErrCannotUseItem
	}
	total, err := granter.AddExp(ctx, charID, amount)
	if err != nil {
		return nil, err
	}
	return pointResult(medalExpKey, "exp Ấn Chương", int64(amount), int64(total)), nil
}

func pointResult(key, label string, amount, total int64) *ItemEffectResult {
	result := NewEffectResult()
	result.GrantedCurrencies = []GrantedCurrencyResult{{ClientKey: key, Delta: amount, Total: float64(total), Label: label}}
	return result
}
