// Open-sourced by BaoLT

// Dismantling: a main weapon returns 40% of the spirit points put into its levels and one repair or skill stone,
// a sub weapon returns one repair stone,
// and so does each gift bag that holds one sub weapon: the whole stack goes at once, as the panel says.
// When the stones cannot be added the bags come back under a new id, given next to the old one with the error.
// The odds between the two stones are not in any source: even chances.
package magicweapon

import (
	"context"
	"errors"
	"math/rand"

	domainitem "mcgame-server/internal/domain/item"
	domainmw "mcgame-server/internal/domain/magicweapon"

	"go.uber.org/zap"
)

const stoneTableType = 28

var subWeaponBags = map[int]bool{
	3849: true, 3850: true, 3851: true, 3852: true, 3853: true, 3854: true, 3855: true, 3856: true, 3857: true, 3858: true,
	4905: true, 4906: true, 4907: true,
}

func (s *Service) resolveBags(ctx context.Context, charID int64, bags *domainitem.Item) (*ResolveResult, *domainitem.Item, *domainitem.Item, int, error) {
	if bags.SlotType != domainitem.SlotTypeBag || bags.StackCount < 1 {
		return nil, nil, nil, 0, errNotWeapon
	}
	count, sid := bags.StackCount, bags.CalculateSID()
	if err := s.itemRepo.Delete(ctx, bags.ID); err != nil {
		return nil, nil, nil, 0, err
	}
	stone, err := s.itemService.AddItem(ctx, charID, domainmw.StoneRepair, domainitem.ItemTypeConsumable, count)
	if err != nil {
		returned := *bags
		returned.ID = 0
		if backErr := s.itemRepo.Create(ctx, &returned); backErr != nil {
			s.logger.Error("MW bags lost", zap.Int64("char_id", charID), zap.Int("bag_tid", bags.TemplateID), zap.Int("count", count), zap.Error(backErr))
			return nil, nil, bags, sid, errors.Join(err, backErr)
		}
		return nil, &returned, bags, sid, err
	}
	s.logger.Info("MW bags resolved", zap.Int64("char_id", charID), zap.Int("bag_tid", bags.TemplateID), zap.Int("count", count))
	return &ResolveResult{Success: true, MaterialType: stoneTableType, MaterialTID: domainmw.StoneRepair, StackNum: count}, stone, bags, sid, nil
}

func (s *Service) ResolveMagicWeapon(ctx context.Context, charID, equipItemID int64) (*ResolveResult, *domainitem.Item, *domainitem.Item, int, error) {
	if bags, err := s.loadOwnedItem(ctx, charID, equipItemID); err == nil && !bags.IsEquipment() && subWeaponBags[bags.TemplateID] {
		return s.resolveBags(ctx, charID, bags)
	}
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
