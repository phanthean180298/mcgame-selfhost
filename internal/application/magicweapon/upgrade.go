// Open-sourced by BaoLT

// A level of the main weapon costs spirit points and changes its level and color only; stats grow by the level table.
package magicweapon

import (
	"context"
	"errors"

	domainchar "mcgame-server/internal/domain/character"
	domainitem "mcgame-server/internal/domain/item"
	domainmw "mcgame-server/internal/domain/magicweapon"

	"go.uber.org/zap"
)

func (s *Service) GetSpiritRequire(ctx context.Context, charID, slotItemID int64) (int64, error) {
	it, _, err := s.loadWeapon(ctx, charID, slotItemID)
	if err != nil {
		return 0, err
	}
	return domainmw.SpiritPrice(it.StarLevel + 1), nil
}

func (s *Service) UpgradeMagicWeapon(ctx context.Context, charID, slotItemID int64) (*UpgradeResult, *domainitem.Item, *domainchar.Character, error) {
	it, tpl, err := s.loadWeapon(ctx, charID, slotItemID)
	if err != nil {
		return nil, nil, nil, err
	}
	if !domainmw.IsMainTemplate(tpl) {
		return &UpgradeResult{FailType: 1, Message: "Chỉ có thần khí chính mới được thăng cấp"}, nil, nil, nil
	}
	if !it.IsBound {
		return &UpgradeResult{FailType: 3, Message: "Thần khí phải khóa trước khi nâng cấp"}, nil, nil, nil
	}
	nextLevel := it.StarLevel + 1
	cost := domainmw.SpiritPrice(nextLevel)
	if cost == 0 {
		return &UpgradeResult{FailType: 2, Message: "Đã đạt cấp tối đa"}, nil, nil, nil
	}
	char, err := s.payer(ctx, charID, cost)
	if errors.Is(err, errNoSpirit) {
		return &UpgradeResult{FailType: 1, Message: err.Error()}, nil, nil, nil
	}
	if err != nil {
		return nil, nil, nil, err
	}
	if nextLevel >= domainmw.UpgradeNumPlayerLevel100 && char.Level < 100 {
		return &UpgradeResult{FailType: 1, Message: "Để tiếp tục thăng cấp nhân vật cần đạt cấp 100"}, nil, nil, nil
	}
	if err := s.addSpirit(ctx, char, -cost); err != nil {
		return nil, nil, nil, err
	}
	it.StarLevel, it.ColorCode = nextLevel, domainmw.LevelColorCode(nextLevel)
	if err := s.persistItem(ctx, it); err != nil {
		return nil, nil, nil, err
	}
	s.logger.Info("MW upgraded", zap.Int64("char_id", charID), zap.Int64("item_id", it.ID), zap.Int("level", nextLevel), zap.Int64("spirit_cost", cost))
	return &UpgradeResult{
		Success: true, NewLevel: nextLevel, NextRequire: domainmw.SpiritPrice(nextLevel + 1), ColorCode: it.ColorCode,
	}, it, char, nil
}
