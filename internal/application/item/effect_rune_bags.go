// Open-sourced by BaoLT

// Bags that hold one level 1 rune. A named bag gives the rune in its own name. The
// purple and orange chests give a random rune of that colour, without the pierce,
// resist pierce and damage kinds their text rules out. Chests that let the player
// choose are not here.
package item

import (
	"context"
	"fmt"
	"strings"

	"mcgame-server/internal/domain/character"
	domainitem "mcgame-server/internal/domain/item"
	"mcgame-server/internal/gamedata/models"
	pkgerrors "mcgame-server/pkg/errors"
)

const (
	runeBagFirst     = 5132
	runeBagLast      = 5207
	runeChestPurple  = 5209
	runeChestOrange  = 5210
	runeBagPrefix    = "Túi Quà "
	runeColorPurple  = 4
	runeColorOrange  = 5
	runeStartLevel   = 1
	runeBagSavedNote = "Bạn nhận được %s, xem trong túi phù văn."
)

var runeNameShort = strings.NewReplacer("Vật Lý", "VL", "Ma Pháp", "MP")

var runeChestExcluded = map[int]bool{14: true, 61: true, 59: true, 60: true, 62: true, 63: true}

type RuneGranter interface {
	GrantRune(ctx context.Context, charID int64, runeID int) (interface{}, error)
}

func (s *Service) SetRuneGranter(g RuneGranter) {
	s.runeGranter = g
}

type runeBagEffectHandler struct {
	service *Service
}

func (h *runeBagEffectHandler) CanHandle(tpl *models.ItemTemplateTemplate) bool {
	if tpl == nil {
		return false
	}
	id := int(tpl.ID)
	return (id >= runeBagFirst && id <= runeBagLast) || id == runeChestPurple || id == runeChestOrange
}

func (h *runeBagEffectHandler) runes(tpl *models.ItemTemplateTemplate) []*models.DecoRuneTemplate {
	color := 0
	switch int(tpl.ID) {
	case runeChestPurple:
		color = runeColorPurple
	case runeChestOrange:
		color = runeColorOrange
	}
	name := runeNameShort.Replace(strings.TrimSpace(strings.TrimPrefix(tpl.Name, runeBagPrefix)))
	pool := make([]*models.DecoRuneTemplate, 0)
	for _, rune := range h.service.gameDataRec.GetAllDecoRunes() {
		if int(rune.Level) != runeStartLevel {
			continue
		}
		if color > 0 {
			if int(rune.Qulity) == color && !runeChestExcluded[int(rune.PropType)] {
				pool = append(pool, rune)
			}
			continue
		}
		if runeNameShort.Replace(strings.TrimSpace(rune.Name)) == name {
			pool = append(pool, rune)
		}
	}
	return pool
}

func (h *runeBagEffectHandler) Apply(ctx context.Context, uctx *UseContext, char *character.Character, it *domainitem.Item, tpl *models.ItemTemplateTemplate) (*ItemEffectResult, error) {
	if h.service == nil || h.service.runeGranter == nil || h.service.gameDataRec == nil {
		return nil, pkgerrors.ErrCannotUseItem
	}
	pool := h.runes(tpl)
	if len(pool) == 0 {
		return nil, pkgerrors.ErrCannotUseItem
	}
	granted := pool[h.service.randomIntInclusive(0, len(pool)-1)]
	bag, err := h.service.runeGranter.GrantRune(ctx, char.ID, int(granted.ID))
	if err != nil {
		return nil, err
	}
	result := NewEffectResult()
	result.Message, result.WonName = fmt.Sprintf(runeBagSavedNote, granted.Name), granted.Name
	result.ClientPushes = []ClientPush{{Method: "onRuneBagUpdate", Payload: bag}}
	return result, nil
}
