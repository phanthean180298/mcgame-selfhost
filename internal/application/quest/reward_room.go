// Room for the reward of a quest, checked before anything is handed over. The original client asks the same two
// questions before it sends the hand-in (QuestPanel.as, checkBag), and the texts are its own.
package quest

import (
	"context"
	"errors"

	appitem "mcgame-server/internal/application/item"
	"mcgame-server/internal/domain/creature"
	pkgitem "mcgame-server/internal/domain/item"
	"mcgame-server/internal/domain/quest"
	"mcgame-server/internal/gamedata/models"
	pkgerrors "mcgame-server/pkg/errors"
)

const awardTypePet = 12

var (
	ErrNoBagRoom = errors.New("Túi không đủ chỗ trống!")
	ErrNoPetRoom = errors.New("Bạn không có đủ chỗ trống trong túi pet!")
)

func (s *Service) ensureRewardRoom(ctx context.Context, qp *quest.QuestProgress, bonusItems []*models.QuestAwardTemplate) error {
	if s.gameDataManager == nil {
		return nil
	}
	awards := append(append([]*models.QuestAwardTemplate{}, s.gameDataManager.GetQuestAwards(qp.QuestID)...), bonusItems...)

	pets, items := 0, make([]appitem.BagGrant, 0, len(awards))
	for _, award := range awards {
		if int(award.Type) == awardTypePet {
			if s.gameDataManager.GetCreature(int(award.ItemID)) != nil {
				pets++
			}
			continue
		}
		if grant, ok := s.bagGrantOf(award); ok {
			items = append(items, grant)
		}
	}

	if err := s.ensurePetRoom(ctx, qp, pets); err != nil {
		return err
	}
	if s.itemService == nil || len(items) == 0 {
		return nil
	}
	err := s.itemService.EnsureBagRoomForAll(ctx, qp.CharacterID, handedOver(qp), items)
	if errors.Is(err, pkgerrors.ErrInventoryFull) {
		return ErrNoBagRoom
	}
	return err
}

func (s *Service) ensurePetRoom(ctx context.Context, qp *quest.QuestProgress, pets int) error {
	if s.petService == nil || pets == 0 {
		return nil
	}
	for _, obj := range qp.Objectives {
		if obj.Type == quest.ObjectiveSubmitPet {
			pets -= max(obj.Required, 0)
		}
	}
	hasRoom, err := s.petService.HasPetCapacity(ctx, qp.CharacterID, pets)
	if err != nil {
		return err
	}
	if !hasRoom {
		return ErrNoPetRoom
	}
	return nil
}

func (s *Service) bagGrantOf(award *models.QuestAwardTemplate) (appitem.BagGrant, bool) {
	templateID := int(award.ItemID)
	grant := appitem.BagGrant{TemplateID: templateID, ItemType: pkgitem.ItemTypeConsumable, Count: int(award.Num), IsBound: true}
	if templateID <= 0 {
		return grant, false
	}
	if int(award.Type) != int(creature.TypeEquiptTemplate) {
		return grant, s.gameDataManager.GetItem(templateID) != nil
	}
	grant.ItemType = pkgitem.ItemTypeEquipment
	grant.ColorCode = pkgitem.QuestRewardEquipmentColorCodeFromQuality(int(award.Q))
	return grant, s.gameDataManager.GetEquipment(templateID) != nil
}

func handedOver(qp *quest.QuestProgress) []appitem.CarriedUse {
	uses := make([]appitem.CarriedUse, 0, len(qp.Objectives))
	for _, obj := range qp.Objectives {
		if obj.Type == quest.ObjectiveCollectItem && obj.Required > 0 {
			uses = append(uses, appitem.CarriedUse{
				TemplateID: obj.Target, Count: obj.Required, TableType: obj.ItemTableType, ColorCode: collectObjectiveColorFilter(&obj),
			})
		}
	}
	return uses
}
