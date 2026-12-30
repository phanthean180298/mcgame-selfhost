// The 16 bags of Quảng Trường Kỳ Thạch. The original data has the prize groups (data_tbl_plan 3-1519 to 3-1551), but does
// not say which bag holds which. Phan approved this table on 30 December 2026. Only the six medals are known by their names.
// Each group gives one prize, drawn by the share of its rows, as getPlanByRate of the original scripts does. A group whose
// shares are less than 1 together, the medals with 0.5, gives nothing for the rest. A prize is locked when its row or the bag is.
// Free places for every group are asked for before the draw.
package item

import (
	"context"
	"fmt"
	"strings"

	"go.uber.org/zap"

	"mcgame-server/internal/gamedata/models"
	pkgerrors "mcgame-server/pkg/errors"
)

const gemBagNeedsRoom = "Cần %d ô trống trong túi để mở túi quà này."

var gemBags = map[int][]string{
	4698: {"3-1522"},
	4699: {"3-1522", "3-1521"},
	4700: {"3-1523"},
	4701: {"3-1523", "3-1520"},
	4702: {"3-1524"},
	4703: {"3-1524", "3-1519"},
	4704: {"3-1525", "3-1519"},
	4705: {"3-1525", "3-1531", "3-1546"},
	4706: {"3-1525", "3-1533", "3-1547"},
	4707: {"3-1525", "3-1532", "3-1548"},
	4693: {"3-1531"},
	4694: {"3-1533"},
	4695: {"3-1532", "3-1549"},
	4696: {"3-1534", "3-1550"},
	4697: {"3-1536", "3-1551"},
	4708: {"3-1545"},
}

func drawGroup(rows []*models.PlanTemplate, chance, roll float64) *models.PlanTemplate {
	total := 0.0
	for _, row := range rows {
		total += row.R
	}
	if len(rows) == 0 || chance >= total {
		return nil
	}
	return drawTreasure(rows, roll)
}

func (s *Service) openGemBag(ctx context.Context, charID int64, locked bool, groups []string, roll func() float64) (*ItemEffectResult, error) {
	pools := make([][]*models.PlanTemplate, 0, len(groups))
	for _, group := range groups {
		pool := treasurePool(s.gameDataRec.PlansOf(group))
		if len(pool) == 0 {
			return nil, pkgerrors.ErrCannotUseItem
		}
		pools = append(pools, pool)
	}
	free, err := s.GetBagRemainingSlots(ctx, charID)
	if err != nil {
		return nil, err
	}
	if free < len(groups) {
		return nil, UseRefusal(fmt.Sprintf(gemBagNeedsRoom, len(groups)))
	}
	result := NewEffectResult()
	won := make([]string, 0, len(groups))
	for _, pool := range pools {
		row := drawGroup(pool, roll(), roll())
		if row == nil {
			continue
		}
		if err := s.giveTreasure(ctx, charID, row, locked || row.B == 1, nil, result); err != nil {
			if len(won) == 0 {
				return nil, err
			}
			s.logger.Error("gem plaza bag: prize not given", zap.Int64("character_id", charID), zap.Int64("plan_id", row.ID), zap.Error(err))
			continue
		}
		won = append(won, fmt.Sprintf("%s x%d", s.treasureName(row), int(row.N)))
	}
	result.Message = "Nhận được: " + strings.Join(won, ", ")
	return result, nil
}
