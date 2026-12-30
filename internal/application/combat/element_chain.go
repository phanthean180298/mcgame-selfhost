// Which skills of the original tables take part in the element chain of the Marksman, and the record of a chain between battles.
// The record (HP and group of the last lighting) is kept in memory until the player leaves or changes the channel; the awaited
// element itself ends with the battle. Rule and source: element_chain.go of the domain package.
// The text of buff 838 (critical blows 1 to 1.5 times more, the chain 0.8 to 1.2) tells what every Marksman already has, so the
// passive gives only its magic attack and HP, which the table row holds.
package combat

import (
	"strings"

	"mcgame-server/internal/domain/combat"
	"mcgame-server/internal/domain/skill"
	"mcgame-server/internal/gamedata/models"
)

const marksmanClass = 4

var chainFamilies = map[string]skill.ChainKind{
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

func chainKindOf(tpl *models.SkillTemplate) skill.ChainKind {
	if !strings.HasPrefix(tpl.ReqClass, "|4") {
		return skill.ChainNone
	}
	return chainFamilies[strings.TrimSuffix(strings.TrimSpace(tpl.Name), "!")]
}

func criticalMoreOf(classID int) float64 {
	if classID == marksmanClass {
		return combat.MarksmanCriticalMore
	}
	return 0
}

func (s *Service) keepChains(battle *combat.Battle) {
	for _, fighter := range battle.Participants {
		if fighter == nil || fighter.EntityType != combat.ParticipantTypeCharacter || fighter.Chain.Kind == skill.ChainNone {
			continue
		}
		s.chainRecords.Store(fighter.EntityID, fighter.Chain)
	}
}

func (s *Service) chainRecord(charID int64) combat.ChainRecord {
	record, _ := s.chainRecords.Load(charID)
	kept, _ := record.(combat.ChainRecord)
	return kept
}

func (s *Service) ForgetChain(charID int64) {
	s.chainRecords.Delete(charID)
}
