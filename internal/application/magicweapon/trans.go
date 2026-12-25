// Open-sourced by BaoLT

// Moves the two numbers of a main weapon to a weaker one of the same kind; the first is gone, the second keeps its
// level and skills. It costs one stone and a tenth of the spirit price of the level of the first weapon.
package magicweapon

import (
	"context"

	domainitem "mcgame-server/internal/domain/item"
	domainmw "mcgame-server/internal/domain/magicweapon"

	"go.uber.org/zap"
)

func (s *Service) TransMagicWeapon(ctx context.Context, charID, srcID, tgtID, stoneID int64) (*TransResult, *domainitem.Item, *domainitem.Item, int, error) {
	src, srcTpl, err := s.loadWeapon(ctx, charID, srcID)
	if err != nil {
		return nil, nil, nil, 0, err
	}
	tgt, _, err := s.loadWeapon(ctx, charID, tgtID)
	if err != nil {
		return nil, nil, nil, 0, err
	}
	if src.ID == tgt.ID || src.TemplateID != tgt.TemplateID || !domainmw.IsMainTemplate(srcTpl) {
		return &TransResult{Message: "Chỉ chuyển được giữa hai thần khí chính cùng loại"}, nil, nil, 0, nil
	}
	first := domainmw.PropFloat(src, domainmw.PropKeyMainPropNum1)
	if domainmw.PropFloat(tgt, domainmw.PropKeyMainPropNum1) >= first {
		return &TransResult{Message: "Thần khí mục tiêu phải có điểm thuộc tính thấp hơn"}, nil, nil, 0, nil
	}
	stone, err := s.loadStone(ctx, charID, stoneID, domainmw.StoneTrans, 1)
	if err != nil {
		return nil, nil, nil, 0, err
	}
	left, err := s.payStonesAndSpirit(ctx, charID, stone, 1, domainmw.TransferPrice(src.StarLevel))
	if err != nil {
		return nil, nil, nil, 0, err
	}

	srcSID, srcWorn := src.CalculateSID(), src.IsEquipped()
	domainmw.SetPropFloat(tgt, domainmw.PropKeyMainPropNum1, first)
	domainmw.SetPropFloat(tgt, domainmw.PropKeyMainPropNum2, domainmw.PropFloat(src, domainmw.PropKeyMainPropNum2))
	tgt.IsBound = true
	if err := s.persistItem(ctx, tgt); err != nil {
		return nil, nil, nil, 0, err
	}
	if err := s.itemRepo.Delete(ctx, src.ID); err != nil {
		return nil, nil, nil, 0, err
	}
	s.revokeSkills(ctx, charID, src, srcWorn)

	s.logger.Info("MW trans", zap.Int64("char_id", charID), zap.Int64("src", src.ID), zap.Int64("tgt", tgt.ID))
	return &TransResult{
		Success: true, Message: "Hoán chuyển thành công", StoneRemaining: left,
		WasEquipped: srcWorn || domainmw.IsMainEquipped(tgt), SkillsLost: srcWorn,
	}, tgt, src, srcSID, nil
}

func (s *Service) revokeSkills(ctx context.Context, charID int64, weapon *domainitem.Item, worn bool) {
	if !worn || s.skillGranter == nil {
		return
	}
	if err := s.skillGranter.RevokeOnUnequip(ctx, charID, weapon); err != nil {
		s.logger.Warn("MW skills not revoked", zap.Int64("char_id", charID), zap.Int64("item_id", weapon.ID), zap.Error(err))
	}
}
