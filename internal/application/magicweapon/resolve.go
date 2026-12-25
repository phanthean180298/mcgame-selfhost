// Open-sourced by BaoLT

// Dismantling: a main weapon returns 40% of the spirit points put into its levels and one repair or skill stone,
// a sub weapon returns one repair stone. The odds between the two stones are not in any source: even chances.
package magicweapon

import (
	"context"
	"math/rand"

	domainitem "mcgame-server/internal/domain/item"
	domainmw "mcgame-server/internal/domain/magicweapon"

	"go.uber.org/zap"
)

const stoneTableType = 28

func (s *Service) ResolveMagicWeapon(ctx context.Context, charID, equipItemID int64) (*ResolveResult, *domainitem.Item, *domainitem.Item, int, error) {
	equip, tpl, err := s.loadWeapon(ctx, charID, equipItemID)
	if err != nil {
		return nil, nil, nil, 0, err
	}
	worn, oldSID := equip.IsEquipped(), equip.CalculateSID()
	isMain := domainmw.IsMainTemplate(tpl)
	stoneID, refund := domainmw.StoneRepair, int64(0)
	if isMain {
		stoneID = [2]int{domainmw.StoneRepair, domainmw.StoneSkill}[rand.Intn(2)]
		refund = domainmw.SpiritRefund(equip.StarLevel)
	}
	if worn {
		if err := s.itemService.EnsureBagRoom(ctx, charID, stoneID, domainitem.ItemTypeConsumable, 1, false, 0); err != nil {
			return nil, nil, nil, 0, err
		}
	}
	char, err := s.payer(ctx, charID, 0)
	if err != nil {
		return nil, nil, nil, 0, err
	}

	if err := s.itemRepo.Delete(ctx, equip.ID); err != nil {
		return nil, nil, nil, 0, err
	}
	if isMain {
		s.revokeSkills(ctx, charID, equip, worn)
	}
	if err := s.addSpirit(ctx, char, refund); err != nil {
		return nil, nil, nil, 0, err
	}
	stone, err := s.itemService.AddItem(ctx, charID, stoneID, domainitem.ItemTypeConsumable, 1)
	if err != nil {
		return nil, nil, nil, 0, err
	}

	s.logger.Info("MW resolved", zap.Int64("char_id", charID), zap.Int64("item_id", equip.ID),
		zap.Int("material_tid", stoneID), zap.Int64("spirit_refund", refund))
	return &ResolveResult{
		Success: true, MaterialType: stoneTableType, MaterialTID: stoneID, StackNum: 1,
		WasEquipped: worn, SkillsLost: worn && isMain,
	}, stone, equip, oldSID, nil
}
