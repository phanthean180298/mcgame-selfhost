// The books of Mật Đạo are scrolls (type 500) that the event carries out; a refused book is not used up.
package item

import (
	"context"
	"errors"
	"testing"

	"mcgame-server/internal/domain/character"
	domainitem "mcgame-server/internal/domain/item"
	"mcgame-server/internal/gamedata/models"
)

type fakeCharmUser struct {
	used    []int
	refusal error
}

func (f *fakeCharmUser) IsCharm(itemID int) bool { return itemID == 128 }

func (f *fakeCharmUser) UseCharm(_ context.Context, _ int64, itemID int) error {
	f.used = append(f.used, itemID)
	return f.refusal
}

func TestPassageBookGoesToItsEvent(t *testing.T) {
	refusal := errors.New("in a group")
	for _, want := range []error{nil, refusal} {
		user := &fakeCharmUser{refusal: want}
		scroll := &scrollEffectHandler{service: &Service{charmUser: user}}
		_, err := scroll.Apply(context.Background(), nil, &character.Character{ID: 1}, &domainitem.Item{}, &models.ItemTemplateTemplate{ID: 128, Type: 500})
		if !errors.Is(err, want) || len(user.used) != 1 || user.used[0] != 128 {
			t.Errorf("used %v, %v, want %v", user.used, err, want)
		}
	}
}
