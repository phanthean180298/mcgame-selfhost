// Medals that give a title. A title the player already holds refuses the use, so the medal is not lost.
// A permanent title whose earlier timed copy has run out is given an end a century away, because the
// title row is still there.
package item

import (
	"context"
	"slices"
	"strconv"
	"strings"
	"time"

	"mcgame-server/internal/domain/character"
	domainitem "mcgame-server/internal/domain/item"
	"mcgame-server/internal/gamedata/models"
	pkgerrors "mcgame-server/pkg/errors"
)

const (
	noteTitleHeld = UseRefusal("Bạn đã có danh hiệu này rồi")
	foreverYears  = 100
)

type titleGrant struct {
	title int
	days  int
}

type timedTitleGranter interface {
	GrantTitleUntil(ctx context.Context, characterID int64, titleID int, until time.Time) error
}

type titleItemEffectHandler struct {
	service *Service
}

func (h *titleItemEffectHandler) CanHandle(tpl *models.ItemTemplateTemplate) bool {
	return tpl != nil && titleItems[int(tpl.ID)].title > 0
}

func (h *titleItemEffectHandler) Apply(ctx context.Context, _ *UseContext, char *character.Character, _ *domainitem.Item, tpl *models.ItemTemplateTemplate) (*ItemEffectResult, error) {
	titles := h.service.titleService
	timed, ok := titles.(timedTitleGranter)
	if titles == nil || !ok {
		return nil, pkgerrors.ErrCannotUseItem
	}
	grant := titleItems[int(tpl.ID)]
	given, err := titles.GrantTitle(ctx, char.ID, grant.title)
	if err != nil {
		return nil, err
	}
	if !given.Added {
		return nil, noteTitleHeld
	}
	listed := slices.Contains(strings.FieldsFunc(given.Titles+","+given.SpecialTitles, notDigit), strconv.Itoa(grant.title))
	if grant.days > 0 || !listed {
		until := time.Now().AddDate(foreverYears, 0, 0)
		if grant.days > 0 {
			until = time.Now().AddDate(0, 0, grant.days)
		}
		if err := timed.GrantTitleUntil(ctx, char.ID, grant.title, until); err != nil {
			return nil, err
		}
	}
	if !listed {
		if given, err = titles.GrantTitle(ctx, char.ID, grant.title); err != nil {
			return nil, err
		}
	}
	result := NewEffectResult()
	result.GrantedTitles = []GrantedTitleResult{{
		TitleID: given.TitleID, Titles: given.Titles, SpecialTitles: given.SpecialTitles, IsSpecial: given.IsSpecial, Added: true,
	}}
	result.RefreshCharacterView = true
	return result, nil
}

func notDigit(r rune) bool { return r < '0' || r > '9' }
