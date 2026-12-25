// Open-sourced by BaoLT

// Rank 8: fifty successful charges take the main weapon from the top of rank 7 to twice the template numbers.
// TBL_ARTIFACT holds one row per charge: the crystals and spirit points it costs, its chance and the numbers it gives.
// The original raises the chance after a failure by an amount no source tells, so a stored bonus counts but none is added.
package magicweapon

import (
	"context"
	"math/rand"

	domainitem "mcgame-server/internal/domain/item"
	domainmw "mcgame-server/internal/domain/magicweapon"
	"mcgame-server/internal/gamedata/models"

	"go.uber.org/zap"
)

const fullChance = 100

func readyForStage(it *domainitem.Item, tpl *models.EquiptTemplateTemplate) bool {
	return it.IsBound && it.StarLevel >= domainmw.StageEightLevel &&
		domainmw.PropFloat(it, domainmw.PropKeyMainPropNum1) >= domainmw.RankLimit(tpl.MainPropNum1, domainmw.RankSeven) &&
		domainmw.PropFloat(it, domainmw.PropKeyMainPropNum2) >= domainmw.RankLimit(tpl.MainPropNum2, domainmw.RankSeven)
}

func nextCharge(rows []*models.ArtifactTemplate, current float64) *models.ArtifactTemplate {
	var next *models.ArtifactTemplate
	for _, row := range rows {
		if float64(row.PropNum1) > current && (next == nil || row.Level < next.Level) {
			next = row
		}
	}
	return next
}

func (s *Service) StageMagicWeapon(ctx context.Context, charID, equipItemID, crystalItemID int64) (*StageResult, *domainitem.Item, error) {
	equip, tpl, err := s.loadWeapon(ctx, charID, equipItemID)
	if err != nil {
		return nil, nil, err
	}
	if !domainmw.IsMainTemplate(tpl) || !readyForStage(equip, tpl) {
		return &StageResult{Message: "Thần khí chính không đủ điều kiện tăng vòng"}, nil, nil
	}
	first := domainmw.PropFloat(equip, domainmw.PropKeyMainPropNum1)
	second := domainmw.PropFloat(equip, domainmw.PropKeyMainPropNum2)
	charge := nextCharge(s.gameData.GetArtifactUpgradesByTid(equip.TemplateID), first)
	if charge == nil {
		return &StageResult{Message: "Thần khí chính đã ở vòng 8"}, nil, nil
	}

	crystals := int(charge.ItemNum)
	stone, err := s.loadStone(ctx, charID, crystalItemID, domainmw.StoneStageEigh, crystals)
	if err != nil {
		return nil, nil, err
	}
	left, err := s.payStonesAndSpirit(ctx, charID, stone, crystals, int64(charge.SpiritNum))
	if err != nil {
		return nil, nil, err
	}

	flag := domainmw.ParseMainFlag(domainmw.PropString(equip, domainmw.PropKeyFlag))
	charged := rand.Float64()*fullChance < float64(charge.Rate)+flag.StageAdd
	message := "Bổ sung năng lượng thất bại"
	if charged {
		message = "Bổ sung năng lượng thành công"
		flag.StageAdd = 0
		first, second = float64(charge.PropNum1), max(second, float64(charge.PropNum2))
		domainmw.SetPropFloat(equip, domainmw.PropKeyMainPropNum1, first)
		domainmw.SetPropFloat(equip, domainmw.PropKeyMainPropNum2, second)
	}
	flagStr, err := flag.Encode()
	if err != nil {
		return nil, nil, err
	}
	domainmw.SetPropString(equip, domainmw.PropKeyFlag, flagStr)
	if err := s.persistItem(ctx, equip); err != nil {
		return nil, nil, err
	}

	s.logger.Info("MW charged", zap.Int64("char_id", charID), zap.Int64("item_id", equip.ID),
		zap.Int("charge", int(charge.Level)), zap.Bool("success", charged))
	return &StageResult{
		Success: true, Message: message, ItemID: equip.ID, FlagStr: flagStr, NewPropNum1: first, NewPropNum2: second,
		StoneRemaining: left, WasEquipped: domainmw.IsMainEquipped(equip),
	}, equip, nil
}
