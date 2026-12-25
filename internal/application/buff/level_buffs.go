// Food buffs whose strength is a part of the character's level. Their rows in the buff table hold no
// numbers; the part is in the description ("bằng 1/8 cấp độ"). Buff 2703 repeats the text of buff 2700 by
// mistake; its food (3908) states confusion and sleep, the same pair as the older food 2424.
package buff

import (
	"context"

	statfeatureapp "mcgame-server/internal/application/statfeature"
	domainchar "mcgame-server/internal/domain/character"
	"mcgame-server/internal/gamedata/models"

	"go.uber.org/zap"
)

type CharacterFinder interface {
	FindByID(ctx context.Context, id int64) (*domainchar.Character, error)
}

type levelBuff struct {
	divisor float64
	props   []int
}

var levelBuffs = map[int]levelBuff{
	1693: {8, []int{domainchar.PropHit}},
	1696: {10, []int{domainchar.PropDodge}},
	1699: {8, []int{domainchar.PropResiCritical}},
	1700: {10, []int{domainchar.PropResiLight}},
	1701: {10, []int{domainchar.PropResiDizzy}},
	1702: {10, []int{domainchar.PropResiPoison, domainchar.PropResiRage}},
	1703: {10, []int{domainchar.PropResiConfusion, domainchar.PropResiSleep}},
	1764: {8, []int{domainchar.PropDodge}},
	1765: {7, []int{domainchar.PropHit}},
	2700: {9, []int{domainchar.PropResiLight}},
	2701: {9, []int{domainchar.PropResiDizzy}},
	2702: {9, []int{domainchar.PropResiPoison, domainchar.PropResiRage}},
	2703: {9, []int{domainchar.PropResiConfusion, domainchar.PropResiSleep}},
}

func (s *Service) SetCharacterFinder(finder CharacterFinder) {
	s.characters = finder
}

func (s *Service) characterLevel(ctx context.Context, characterID int64) int {
	if s.characters == nil {
		return 0
	}
	char, err := s.characters.FindByID(ctx, characterID)
	if err != nil || char == nil {
		s.logger.Warn("buff: level not found", zap.Int64("character_id", characterID), zap.Error(err))
		return 0
	}
	return char.Level
}

func (b levelBuff) apply(bonuses *domainchar.EquipmentStatBonuses, level int) {
	for _, prop := range b.props {
		statfeatureapp.ApplyBuffTemplateBonus(bonuses, &models.BuffTemplate{
			Prop1:    float64(prop),
			PropNum1: float64(level) / b.divisor,
		})
	}
}
