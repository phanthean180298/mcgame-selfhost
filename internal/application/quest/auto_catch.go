// The automatic player of the web client hunts a pet for a quest. While it says so, the character meets only that
// creature, and catching it never fails. The client only names the quest: whether the quest is active, which creature
// it wants and how many are still missing is read here every time. The word of the client is good for a short while,
// so nothing has to be undone when it leaves.
package quest

import (
	"context"
	"time"

	domainpet "mcgame-server/internal/domain/pet"
	"mcgame-server/internal/domain/quest"
)

const autoCatchLasts = 2 * time.Minute

type autoCatch struct {
	questID int
	until   time.Time
}

type CatchWish struct {
	CreatureID int
	Missing    int
}

func (s *Service) StartAutoCatch(ctx context.Context, charID int64, questID int) bool {
	s.autoCatches.Delete(charID)
	if _, ok := s.missingPet(ctx, charID, questID); !ok {
		return false
	}
	s.autoCatches.Store(charID, autoCatch{questID: questID, until: time.Now().Add(autoCatchLasts)})
	return true
}

func (s *Service) StopAutoCatch(charID int64) {
	s.autoCatches.Delete(charID)
}

func (s *Service) AutoCatchWish(ctx context.Context, charID int64) (CatchWish, bool) {
	kept, ok := s.autoCatches.Load(charID)
	if !ok {
		return CatchWish{}, false
	}
	wish := kept.(autoCatch)
	if time.Now().After(wish.until) {
		s.autoCatches.Delete(charID)
		return CatchWish{}, false
	}
	return s.missingPet(ctx, charID, wish.questID)
}

func (s *Service) missingPet(ctx context.Context, charID int64, questID int) (CatchWish, bool) {
	if questID <= 0 {
		return CatchWish{}, false
	}
	progress, err := s.GetQuestProgress(ctx, charID, questID)
	if err != nil || progress.Status != quest.QuestStatusActive {
		return CatchWish{}, false
	}
	for _, objective := range progress.Objectives {
		missing := objective.Required - objective.Current
		if objective.Type == quest.ObjectiveSubmitPet && missing > 0 && domainpet.PetQuestQualityThreshold(objective.Quality) == 0 {
			return CatchWish{CreatureID: objective.Target, Missing: missing}, true
		}
	}
	return CatchWish{}, false
}
