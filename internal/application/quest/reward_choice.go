// Quests of the original with "at" 2 let the player take one of their rewards; experience and money come besides
// (QuestPanel.as, finishQuest). The client sends the id of the chosen award row as "s", and the refusal is its own
// text. rewardChoiceOpen stays false until the client that lets players choose is in use: until then all are given.
package quest

import (
	"errors"

	"mcgame-server/internal/gamedata/models"
)

const (
	awardOneOfAll = 2
	noAwardChosen = -1
)

var rewardChoiceOpen = false

var ErrNoRewardChosen = errors.New("Vui lòng chọn 1 phần thưởng!")

func (s *Service) awardsOf(questID int, chosen int64) ([]*models.QuestAwardTemplate, error) {
	if s.gameDataManager == nil {
		return nil, nil
	}
	awards := s.gameDataManager.GetQuestAwards(questID)
	tpl := s.gameDataManager.GetQuest(questID)
	if !rewardChoiceOpen || tpl == nil || int(tpl.At) != awardOneOfAll || len(awards) == 0 {
		return awards, nil
	}
	for _, award := range awards {
		if award.ID == chosen {
			return []*models.QuestAwardTemplate{award}, nil
		}
	}
	return nil, ErrNoRewardChosen
}

func withBonus(awards, bonus []*models.QuestAwardTemplate) []*models.QuestAwardTemplate {
	return append(append(make([]*models.QuestAwardTemplate, 0, len(awards)+len(bonus)), awards...), bonus...)
}
