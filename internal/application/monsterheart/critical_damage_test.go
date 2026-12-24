package monsterheart

import (
	"testing"

	domainchar "mcgame-server/internal/domain/character"
	"mcgame-server/internal/gamedata/models"
)

type oneHeart struct{ Catalog }

func (oneHeart) GetMonsterHeart(int) *models.CreaturehHeartTemplate {
	return &models.CreaturehHeartTemplate{PropType: 71, Propnum: 2000}
}

func (oneHeart) GetHeartVessel(int) *models.CreaturehContainTemplate { return nil }

func TestCriticalDamageOfAHeartIsAFractionOfOne(t *testing.T) {
	state := &State{HadActHole: map[int]map[int]int{1: {1: 5}}}

	got := Bonuses(oneHeart{}, state).Float[domainchar.PropCriticalDamage]

	if got != 20 {
		t.Errorf("critical damage = %v, want 20 percent", got)
	}
}
