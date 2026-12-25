// Open-sourced by BaoLT

// A reset costs five stones and 40000 spirit points and rolls both numbers anew between rank 1 and the top of rank 7.
// The odds inside that range are not in any source: every whole number is equally likely.
package magicweapon

import (
	"context"
	"math/rand"

	domainitem "mcgame-server/internal/domain/item"
	domainmw "mcgame-server/internal/domain/magicweapon"

	"go.uber.org/zap"
)

func (s *Service) QueryMWResetPropMax(ctx context.Context, charID, equipItemID int64) (*QueryResetMaxResult, error) {
	_, tpl, err := s.loadWeapon(ctx, charID, equipItemID)
	if err != nil {
		return nil, err
	}
	if !domainmw.IsMainTemplate(tpl) {
		return &QueryResetMaxResult{}, nil
	}
	return &QueryResetMaxResult{
		Success:         true,
		MaxMainPropNum1: domainmw.RankLimit(tpl.MainPropNum1, domainmw.RankSeven),
		MaxMainPropNum2: domainmw.RankLimit(tpl.MainPropNum2, domainmw.RankSeven),
	}, nil
}

func (s *Service) MagicWeaponResetProp(ctx context.Context, charID, equipItemID, stoneItemID int64) (*ResetPropPreviewResult, error) {
	equip, tpl, err := s.loadWeapon(ctx, charID, equipItemID)
	if err != nil {
		return nil, err
	}
	if !domainmw.IsMainTemplate(tpl) || !equip.IsBound || equip.StarLevel < domainmw.MWResetLevelLimit {
		return nil, errNotResettable
	}
	stone, err := s.loadStone(ctx, charID, stoneItemID, domainmw.StoneProp, domainmw.ResetStoneNeed)
	if err != nil {
		return nil, err
	}
	left, err := s.payStonesAndSpirit(ctx, charID, stone, domainmw.ResetStoneNeed, domainmw.ResetSpiritualityNeed)
	if err != nil {
		return nil, err
	}

	preview := &PendingPropReset{
		ItemID:          equip.ID,
		NewMainPropNum1: domainmw.RollAnyRank(tpl.MainPropNum1, rand.Float64),
		OldMainPropNum1: domainmw.PropFloat(equip, domainmw.PropKeyMainPropNum1),
		NewMainPropNum2: domainmw.RollAnyRank(tpl.MainPropNum2, rand.Float64),
		OldMainPropNum2: domainmw.PropFloat(equip, domainmw.PropKeyMainPropNum2),
	}
	s.pendingResetMu.Lock()
	s.pendingReset[charID] = preview
	s.pendingResetMu.Unlock()

	s.logger.Info("MW prop reset preview generated", zap.Int64("char_id", charID), zap.Int64("item_id", equip.ID),
		zap.Float64("new_p1", preview.NewMainPropNum1), zap.Float64("new_p2", preview.NewMainPropNum2))
	return &ResetPropPreviewResult{Success: true, StoneRemaining: left, Preview: preview}, nil
}

func (s *Service) ApplyMWResetProp(ctx context.Context, charID int64) (*ResetPropApplyResult, *domainitem.Item, error) {
	s.pendingResetMu.Lock()
	preview, ok := s.pendingReset[charID]
	if !ok {
		s.pendingResetMu.Unlock()
		return &ResetPropApplyResult{Applied: false}, nil, nil
	}
	delete(s.pendingReset, charID)
	s.pendingResetMu.Unlock()

	equip, _, err := s.loadWeapon(ctx, charID, preview.ItemID)
	if err != nil {
		return nil, nil, err
	}
	domainmw.SetPropFloat(equip, domainmw.PropKeyMainPropNum1, preview.NewMainPropNum1)
	domainmw.SetPropFloat(equip, domainmw.PropKeyMainPropNum2, preview.NewMainPropNum2)
	if err := s.persistItem(ctx, equip); err != nil {
		return nil, nil, err
	}

	s.logger.Info("MW prop reset applied",
		zap.Int64("char_id", charID),
		zap.Int64("item_id", equip.ID))

	return &ResetPropApplyResult{
		Applied:      true,
		ItemID:       equip.ID,
		MainPropNum1: preview.NewMainPropNum1,
		MainPropNum2: preview.NewMainPropNum2,
		WasEquipped:  domainmw.IsMainEquipped(equip),
	}, equip, nil
}

func (s *Service) ClearPendingReset(charID int64) {
	s.pendingResetMu.Lock()
	delete(s.pendingReset, charID)
	s.pendingResetMu.Unlock()
}
