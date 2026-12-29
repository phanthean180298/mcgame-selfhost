package title

import (
	"context"
	"testing"
	"time"

	domainbuff "mcgame-server/internal/domain/buff"
	"mcgame-server/internal/gamedata/models"

	"go.uber.org/zap"
)

type iconTables struct{ titleTables }

func (t iconTables) GetTitle(id int) *models.TitleTemplate {
	template := t.titleTables.GetTitle(id)
	if template != nil && id == 211 {
		template.K = timedKind
	}
	return template
}

func TestIconsShowTheWornTitleAndEveryTimedOne(t *testing.T) {
	now := time.Now()
	ended, later := now.Add(-time.Hour), now.Add(48*time.Hour)
	for name, one := range map[string]struct {
		worn int
		held []Owned
		want map[string]int
	}{
		"nothing":              {want: map[string]int{}},
		"worn lasting":         {worn: 1, held: []Owned{{TitleID: 1}}, want: map[string]int{"0": domainbuff.TypePermanent}},
		"lasting but not worn": {held: []Owned{{TitleID: 1}}, want: map[string]int{}},
		"worn without a state": {worn: 2, want: map[string]int{}},
		"timed":                {held: []Owned{{TitleID: 211, Obtained: now, ExpiresAt: &later}}, want: map[string]int{"2100000211": domainbuff.TypeTimed}},
		"timed without an end": {held: []Owned{{TitleID: 211}}, want: map[string]int{"2100000211": domainbuff.TypePermanent}},
		"timed that has ended": {held: []Owned{{TitleID: 211, ExpiresAt: &ended}}, want: map[string]int{}},
	} {
		service := NewService(&wornRepo{titleTestRepo: titleTestRepo{held: one.held}, worn: one.worn}, zap.NewNop())
		service.SetGameDataProvider(iconTables{})
		got, err := service.Icons(context.Background(), 1)
		if err != nil || len(got) != len(one.want) {
			t.Fatalf("%s: %v, %v", name, got, err)
		}
		for key, kind := range one.want {
			if icon, _ := got[key].(map[string]any); icon == nil || icon["type"] != kind {
				t.Errorf("%s: %v instead of kind %d", name, got[key], kind)
			}
		}
	}
}
