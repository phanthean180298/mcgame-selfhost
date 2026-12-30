// Thu Hồi Vật Tư (quest 1863): a Bảo Rương Vật Tư for silver, as many times a day as "lm" of the quest says. The chest,
// the silver and the count of the day are written in one transaction, and the count alone decides whether the quest may
// be taken again. When the counts cannot be read the quest stays closed. "lm" of other quests is not read.
package quest

import (
	"context"
	"errors"
	"fmt"
	"slices"
	"time"

	"mcgame-server/internal/domain/grant"
	"mcgame-server/internal/domain/quest"
	"mcgame-server/internal/gamedata/models"
	pkgerrors "mcgame-server/pkg/errors"

	"go.uber.org/zap"
)

const supplyChestQuest = 1863

var ErrHandInLimit = errors.New("Hôm nay bạn đã giao đủ số lần, hãy quay lại vào ngày mai.")

type HandIn struct {
	CharacterID int64
	QuestID     int
	ItemID      int64
	TemplateID  int
	Money       int64
	Day         time.Time
	Kind        string
	Most        int
}

type HandInStore func(ctx context.Context, handIn HandIn) error

type Spender interface {
	Spend(ctx context.Context, spend grant.Spend, store grant.SpendStore) (*grant.Taken, error)
}

func (s *Service) SetHandIn(spender Spender, store HandInStore) {
	s.spender, s.handIn = spender, store
}

func handInKind(questID int) string { return fmt.Sprintf("quest_%d", questID) }

func (s *Service) handInQuest(questID int) *models.QuestTemplate {
	if questID != supplyChestQuest || s.handIn == nil || s.spender == nil || s.dailyCounts == nil || s.gameDataManager == nil {
		return nil
	}
	tpl := s.gameDataManager.GetQuest(questID)
	if tpl == nil || tpl.MoneyNum <= 0 || tpl.Lm <= 0 {
		return nil
	}
	return tpl
}

func (s *Service) isHandIn(questID int) bool { return s.handInQuest(questID) != nil }

func (s *Service) handInsLeft(ctx context.Context, charID int64, completed []int) []int {
	tpl := s.handInQuest(supplyChestQuest)
	if tpl == nil {
		return completed
	}
	open := slices.DeleteFunc(slices.Clone(completed), func(id int) bool { return id == supplyChestQuest })
	counts, err := s.dailyCounts.List(ctx, charID, time.Now())
	if err != nil {
		s.logger.Warn("Daily count not read, the quest stays closed", zap.Int64("character_id", charID), zap.Error(err))
		return append(open, supplyChestQuest)
	}
	if counts[handInKind(supplyChestQuest)] >= int(tpl.Lm) {
		return append(open, supplyChestQuest)
	}
	return open
}

func (s *Service) completeHandIn(ctx context.Context, qp *quest.QuestProgress) (*quest.QuestProgress, map[string]interface{}, error) {
	tpl := s.handInQuest(qp.QuestID)
	if err := s.syncCollectObjectives(ctx, qp); err != nil {
		return nil, nil, err
	}
	if tpl == nil || !qp.CanComplete() || len(qp.Objectives) != 1 || qp.Objectives[0].Required != 1 {
		return nil, nil, pkgerrors.ErrInvalidInput
	}
	templateID := qp.Objectives[0].Target
	itemID, err := s.bagItem(ctx, qp.CharacterID, templateID)
	if err != nil {
		return nil, nil, err
	}
	handIn := HandIn{
		CharacterID: qp.CharacterID, QuestID: qp.QuestID, ItemID: itemID, TemplateID: templateID,
		Money: int64(tpl.MoneyNum), Day: time.Now(), Kind: handInKind(qp.QuestID), Most: int(tpl.Lm),
	}
	taken, err := s.spender.Spend(ctx, grant.Spend{
		CharacterID: qp.CharacterID, ItemID: itemID, ItemCount: 1, BoundToo: true, EarnMoney: handIn.Money,
	}, func(ctx context.Context, _ grant.Taken) error { return s.handIn(ctx, handIn) })
	if err != nil {
		return nil, nil, err
	}
	rewards := map[string]interface{}{
		"money": handIn.Money, "currencyChanges": map[string]int64{"money": handIn.Money}, "consumedItems": consumedOf(taken),
	}
	s.closeHandIn(ctx, qp, rewards)
	return qp, rewards, nil
}

func (s *Service) bagItem(ctx context.Context, charID int64, templateID int) (int64, error) {
	if s.itemService == nil {
		return 0, pkgerrors.ErrInvalidInput
	}
	items, err := s.itemService.GetInventory(ctx, charID)
	if err != nil {
		return 0, err
	}
	for _, it := range items {
		if it.TemplateID == templateID && it.IsConsumable() && it.StackCount > 0 {
			return it.ID, nil
		}
	}
	return 0, pkgerrors.ErrInvalidInput
}

func consumedOf(taken *grant.Taken) []map[string]interface{} {
	entry := map[string]interface{}{"deleted": taken.Left == nil, "sid": taken.Item.CalculateSID(), "id": taken.Item.ID}
	if taken.Left != nil {
		entry["item"] = taken.Left.ToDTO()
	}
	return []map[string]interface{}{entry}
}

func (s *Service) closeHandIn(ctx context.Context, qp *quest.QuestProgress, rewards map[string]interface{}) {
	qp.Complete()
	if err := s.questRepo.Delete(ctx, qp.ID); err != nil {
		s.logger.Warn("Handed in quest not closed", zap.Int64("character_id", qp.CharacterID), zap.Error(err))
	}
	history := &quest.QuestHistory{CharacterID: qp.CharacterID, QuestID: qp.QuestID, CompletedAt: time.Now(), RewardsClaimed: map[string]interface{}{"money": rewards["money"]}}
	if err := s.questRepo.RecordHistory(ctx, history); err != nil {
		s.logger.Warn("Failed to record quest history", zap.Error(err))
	}
	s.recordQuest(ctx, qp.CharacterID, qp.QuestID)
	if s.charRepo == nil {
		return
	}
	if char, err := s.charRepo.FindByID(ctx, qp.CharacterID); err == nil && char != nil {
		rewards["char"], rewards["oldLevel"], rewards["newLevel"] = char, char.Level, char.Level
	}
}
