// Open-sourced by BaoLT

// Boxes for the fairies whose contents the item text states: one named fairy, a random fairy card, three fairy fruits with odds 20, 30 and 50, and the bag
// that lets the player choose one of two fairy skill books.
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
	fairyBoxLevel      = 80
	fairyBookChoiceBag = 3639
	itemTableType      = 29
	oddsTotal          = 100
)

const ErrFairyBoxLevel = UseRefusal("Cần đạt cấp 80 để mở túi quà này")

var fairyBoxes = map[int]int{
	3394: 2, 3395: 3, 3396: 4, 3397: 5, 3398: 6, 3609: 7, 3817: 8, 3818: 9,
	4010: 10, 4030: 11, 6609: 12, 6610: 13, 6611: 14,
}

type oddsRow struct{ item, count, odds int }

var fairyItemBoxes = map[int][]oddsRow{
	3990: {{4011, 1, 25}, {4012, 1, 25}, {4013, 1, 25}, {4014, 1, 25}},
	7247: {{3392, 3, 20}, {3391, 3, 30}, {3390, 3, 50}},
}

var fairyBookChoices = []int{3577, 3578}

type FairyGranter interface {
	Adopt(ctx context.Context, charID int64, tid int) (map[string]interface{}, error)
}

func (s *Service) SetFairyGranter(g FairyGranter) {
	s.fairyGranter = g
}

type fairyBoxEffectHandler struct {
	service *Service
}

func (h *fairyBoxEffectHandler) CanHandle(tpl *models.ItemTemplateTemplate) bool {
	if tpl == nil {
		return false
	}
	id := int(tpl.ID)
	return fairyBoxes[id] > 0 || len(fairyItemBoxes[id]) > 0 || id == fairyBookChoiceBag
}

func (h *fairyBoxEffectHandler) Apply(ctx context.Context, uctx *UseContext, char *character.Character, it *domainitem.Item, tpl *models.ItemTemplateTemplate) (*ItemEffectResult, error) {
	id := int(tpl.ID)
	if tid := fairyBoxes[id]; tid > 0 {
		return h.openFairy(ctx, char, tid, tpl.Name)
	}
	if rows := fairyItemBoxes[id]; len(rows) > 0 {
		return h.openItems(ctx, char, rows, it.IsBound, tpl.Name)
	}
	result := NewEffectResult()
	result.ConsumeItem = false
	result.GiftBox = &GiftBoxData{GetNum: 1}
	for _, book := range fairyBookChoices {
		result.GiftBox.Choices = append(result.GiftBox.Choices, &GiftBoxChoice{TableType: itemTableType, ID: book, StackNum: 1})
	}
	return result, nil
}

func (h *fairyBoxEffectHandler) openFairy(ctx context.Context, char *character.Character, tid int, name string) (*ItemEffectResult, error) {
	if h.service.fairyGranter == nil {
		return nil, pkgerrors.ErrCannotUseItem
	}
	if char.Level < fairyBoxLevel {
		return nil, ErrFairyBoxLevel
	}
	fairy, err := h.service.fairyGranter.Adopt(ctx, char.ID, tid)
	if err != nil {
		return nil, err
	}
	result := NewEffectResult()
	result.Message = fmt.Sprintf("Đã mở %s.", name)
	result.ClientPushes = []ClientPush{{Method: "onAddFairy", Payload: fairy}}
	return result, nil
}

func (h *fairyBoxEffectHandler) openItems(ctx context.Context, char *character.Character, rows []oddsRow, bound bool, name string) (*ItemEffectResult, error) {
	row := pickByOdds(rows, h.service.randomIntInclusive(1, oddsTotal))
	spec := []bagRewardSpec{{TemplateID: row.item, ItemType: domainitem.ItemTypeConsumable, Count: row.count}}
	if err := h.service.ensureBagCapacityForRewards(ctx, char.ID, spec); err != nil {
		return nil, err
	}
	added, err := h.service.AddItemWithBindAndColor(ctx, char.ID, row.item, domainitem.ItemTypeConsumable, row.count, bound, 0)
	if err != nil {
		return nil, err
	}
	result := NewEffectResult()
	result.Message = fmt.Sprintf("Đã mở %s.", name)
	result.GrantedItems = []*GrantedItemResult{{TemplateID: row.item, Count: row.count, Item: added}}
	return result, nil
}

func pickByOdds(rows []oddsRow, roll int) oddsRow {
	for _, row := range rows {
		if roll <= row.odds {
			return row
		}
		roll -= row.odds
	}
	return rows[len(rows)-1]
}
