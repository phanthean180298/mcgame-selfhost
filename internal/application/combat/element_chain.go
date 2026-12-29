// Reads the element chain of the Marksman from the original tables: which skills take part, and the passive of buff 838
// (critical blows from 1 to 1.5 times more, the chain from 0.8 to 1.2 times more).
// The element a character awaits is kept in memory from one battle to the next, until the character goes offline, as the guide
// named in the domain package tells.
// Dark skills say they light Water, Fire, Wind or Earth without telling which. Only one case is known, level 4 of
// Tinh Ha Chan Dong lights Water, from the guide of players named in the domain package.
package combat

import (
	"context"
	"regexp"
	"strings"

	"mcgame-server/internal/domain/combat"
	"mcgame-server/internal/domain/skill"
	"mcgame-server/internal/gamedata/models"

	"go.uber.org/zap"
)

const (
	knownDarkLevel   = 4
	knownDarkLights  = 5
	plainCritical    = 2.0
	largeDarkElement = 2
)

var (
	chainFamilies = map[string]skill.ChainKind{
		"Phi Vũ":                skill.ChainSingle,
		"Băng Trùy":             skill.ChainSmallGroup,
		"Cuồng Phong Đạn":       skill.ChainSmallGroup,
		"Vẫn Thạch":             skill.ChainSmallGroup,
		"Viêm Bạo":              skill.ChainSmallGroup,
		"Đại Địa Chi Nộ":        skill.ChainLargeGroup,
		"Hải Vương Hống":        skill.ChainLargeGroup,
		"Nộ Hỏa Xung Thiên":     skill.ChainLargeGroup,
		"Vân Phong Biến Chuyển": skill.ChainLargeGroup,
		"Tinh Hà Chấn Động":     skill.ChainLargeGroup,
	}
	chainRaise    = regexp.MustCompile(`chuỗi nguyên tố tăng từ (\d+(?:[.,]\d+)?) đến (\d+(?:[.,]\d+)?)`)
	criticalRaise = regexp.MustCompile(`bạo kích tăng từ (\d+(?:[.,]\d+)?) lần đến (\d+(?:[.,]\d+)?)`)
)

func chainKindOf(tpl *models.SkillTemplate) skill.ChainKind {
	if !strings.HasPrefix(tpl.ReqClass, "|4") {
		return skill.ChainNone
	}
	return chainFamilies[strings.TrimSuffix(strings.TrimSpace(tpl.Name), "!")]
}

func darkLights(tpl *models.SkillTemplate) int {
	if chainKindOf(tpl) == skill.ChainLargeGroup && int(tpl.Element) == largeDarkElement && int(tpl.Level) == knownDarkLevel {
		return knownDarkLights
	}
	return 0
}

func readChainPassive(text string) (chain, critical float64) {
	if m := chainRaise.FindStringSubmatch(text); m != nil {
		chain = (number(m[2]) - number(m[1])) * percentBase
	}
	if m := criticalRaise.FindStringSubmatch(text); m != nil {
		critical = (number(m[2]) - number(m[1])) / plainCritical * percentBase
	}
	return chain, critical
}

func (s *Service) addChainPassive(ctx context.Context, charID int64, player *combat.Participant) {
	gm := s.getGameDataManager()
	if s.skillRepo == nil || gm == nil {
		return
	}
	learned, err := s.skillRepo.FindByCharacterID(ctx, charID)
	if err != nil {
		s.logger.Warn("Element chain passive not read", zap.Int64("character_id", charID), zap.Error(err))
		return
	}
	for _, entry := range learned {
		tpl := gm.GetSkill(entry.SkillID)
		if tpl == nil || int(tpl.Kind) != learnedPassiveKind {
			continue
		}
		buff := gm.GetBuff(int(tpl.BuffID))
		if buff == nil {
			continue
		}
		chain, critical := readChainPassive(tidyText(buff.Description))
		if chain == 0 {
			continue
		}
		player.CriticalDmg += int(critical)
		player.RoundBuffs = append(player.RoundBuffs, combat.RoundBuff{Cycle: 1, Rounds: 1, Effect: combat.EffectElementChain, Percent: chain, Chance: alwaysWorks})
		return
	}
}

func (s *Service) keepElements(battle *combat.Battle) {
	for _, fighter := range battle.Participants {
		if fighter == nil || fighter.EntityType != combat.ParticipantTypeCharacter {
			continue
		}
		if fighter.AwaitedElement == 0 {
			s.awaitedElements.Delete(fighter.EntityID)
			continue
		}
		s.awaitedElements.Store(fighter.EntityID, fighter.AwaitedElement)
	}
}

func (s *Service) awaitedElement(charID int64) int {
	element, _ := s.awaitedElements.Load(charID)
	kept, _ := element.(int)
	return kept
}
