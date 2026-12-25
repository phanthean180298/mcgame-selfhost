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
	5994: {character.CurrencyMagicCrystalPre, 100},
	5947: {character.CurrencyMagicCrystalLimit, 200},
	5993: {character.CurrencyMagicCrystalLimit, 10},
	4885: {character.CurrencyNpPoint, 500},
	4674: {character.CurrencyStoneSealPoint, 50},
	4960: {character.CurrencySoulPoints, 50000},
	5238: {character.CurrencyDecoSilver, 20},
	5239: {character.CurrencyDecoSilver, 50},
	5240: {character.CurrencyDecoSilver, 100},
	5241: {character.CurrencyDecoSilver, 200},
	5242: {character.CurrencyDecoSilver, 500},
	5243: {character.CurrencyDecoSilver, 1000},
	5288: {character.CurrencyHeiyaoshiPoint, 500},
	5289: {character.CurrencyHeiyaoshiPoint, 800},
	6284: {character.CurrencyHeiyaoshiPoint2, 370},
	6286: {character.CurrencyHeiyaoshiPoint2, 5},
	5353: {character.CurrencyWarSprite, 50},
	5354: {character.CurrencyWarSprite, 200},
	5355: {character.CurrencyWarSprite, 1000},
	5884: {character.CurrencyMhJingshi, 1},
	5298: {character.CurrencyRealSoulCrystal, 100},
	5299: {character.CurrencyRealSoulCrystal, 200},
	5300: {character.CurrencyRealSoulCrystal, 300},
	5301: {character.CurrencyRealSoulCrystal, 400},
	5302: {character.CurrencyRealSoulCrystal, 500},
}

var secondPointGrant = map[int]pointGrant{
	5354: {character.CurrencyBattleSprite, 60},
	5355: {character.CurrencyBattleSprite, 200},
}

var soulExpItems = map[int]int64{4839: 100, 4884: 1000, 4857: 15000}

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
		result, err := grantPoints(char, grant)
		if second, both := secondPointGrant[id]; both && err == nil {
			more, err := grantPoints(char, second)
			if err != nil {
				return nil, err
			}
			result.absorb(more)
		}
		return result, err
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
