// Books and chests that turn into money, with the amounts of their original text. Silver ones give silver
// when they are not locked and locked silver when they are. "Kim phiếu" is locked gold. The gift bags of the
// "Chiêu Tài" and "Độc Hưởng" series also hold the bag of the next level.
package item

import (
	"context"

	"mcgame-server/internal/domain/character"
	domainitem "mcgame-server/internal/domain/item"
	"mcgame-server/internal/gamedata/models"
)

type moneyKind int

const (
	silverByLock moneyKind = iota
	lockedGold
	freeGold
)

type moneyBook struct {
	kind   moneyKind
	amount int64
	next   int
}

var moneyBooks = map[int]moneyBook{
	1063: {amount: 1000},
	1132: {amount: 100000},
	2271: {amount: 100000},
	2272: {amount: 1000000},
	2273: {amount: 10000000},
	6734: {kind: freeGold, amount: 680},
	642:  {kind: lockedGold, amount: 100},
	653:  {kind: lockedGold, amount: 500},
	1064: {kind: lockedGold, amount: 50},
	3436: {kind: lockedGold, amount: 300},
	3840: {kind: lockedGold, amount: 88},
	3841: {kind: lockedGold, amount: 188},
	3842: {kind: lockedGold, amount: 288},
	3843: {kind: lockedGold, amount: 588},
	3844: {kind: lockedGold, amount: 1888},
	4986: {kind: lockedGold, amount: 300},
	5341: {kind: lockedGold, amount: 600},
}

var moneyBagSeries = map[int][]int64{
	3456: {300, 200, 100, 100, 100, 100},
	5002: {50, 50, 100, 100, 150, 150, 150, 200, 400},
	5011: {400, 600, 600, 700, 800, 1200, 1700, 1900, 2100},
	5020: {900, 1200, 1200, 1400, 1900, 3000, 3500, 5000, 6000},
}

func moneyBookOf(templateID int) (moneyBook, bool) {
	if book, ok := moneyBooks[templateID]; ok {
		return book, true
	}
	for first, amounts := range moneyBagSeries {
		place := templateID - first
		if place < 0 || place >= len(amounts) {
			continue
		}
		book := moneyBook{kind: lockedGold, amount: amounts[place]}
		if place < len(amounts)-1 {
			book.next = templateID + 1
		}
		return book, true
	}
	return moneyBook{}, false
}

type moneyBookEffectHandler struct {
	service *Service
}

func (h *moneyBookEffectHandler) CanHandle(tpl *models.ItemTemplateTemplate) bool {
	if tpl == nil {
		return false
	}
	_, ok := moneyBookOf(int(tpl.ID))
	return ok
}

func (h *moneyBookEffectHandler) Apply(ctx context.Context, _ *UseContext, char *character.Character, it *domainitem.Item, tpl *models.ItemTemplateTemplate) (*ItemEffectResult, error) {
	book, _ := moneyBookOf(int(tpl.ID))
	result := NewEffectResult()
	if book.next > 0 {
		var err error
		result, err = h.service.grantSpecs(ctx, char.ID, []bagRewardSpec{{TemplateID: book.next, ItemType: domainitem.ItemTypeConsumable, Count: 1, IsBound: it.IsBound}})
		if err != nil {
			return nil, err
		}
	}
	result.GrantedCurrencies = []GrantedCurrencyResult{book.pay(char, it.IsBound)}
	return result, nil
}

func (b moneyBook) pay(char *character.Character, locked bool) GrantedCurrencyResult {
	key, label, purse := "goldBind", "Kim phiếu", &char.GoldBind
	switch {
	case b.kind == freeGold:
		key, label, purse = "gold", "Vàng", &char.Gold
	case b.kind == silverByLock && locked:
		key, label, purse = "moneyBind", "Ngân phiếu", &char.MoneyBind
	case b.kind == silverByLock:
		key, label, purse = "money", "Bạc", &char.Money
	}
	*purse += b.amount
	return GrantedCurrencyResult{ClientKey: key, Delta: b.amount, Total: float64(*purse), Label: label}
}
