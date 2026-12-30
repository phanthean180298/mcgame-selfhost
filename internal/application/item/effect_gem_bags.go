// The 16 bags of Quảng Trường Kỳ Thạch. The original data has the prize groups (data_tbl_plan 3-1519 to 3-1551), but does
// not say which bag holds which. Phan approved the starting rows on 30 December 2026; both the bags (table gem_bags) and the
// groups (rows of the plan) can be changed on the admin page while the server runs. Only the six medals are known by their names.
// Each group gives one prize, drawn by the share of its rows, as getPlanByRate of the original scripts does. A group whose
// shares are less than 1 together, the medals with 0.5, gives nothing for the rest. A prize is locked when its row or the bag is.
// Free places for every group are asked for before the draw.
package item

import (
	"context"
	"fmt"
	"strings"

	"go.uber.org/zap"

	"mcgame-server/internal/domain/rewardbook"
	"mcgame-server/internal/gamedata/models"
	pkgerrors "mcgame-server/pkg/errors"
)

const gemBagNeedsRoom = "Cần %d ô trống trong túi để mở túi quà này."

const (
	firstGemBag = 4693
	lastGemBag  = 4708
	gemGroup    = "3-%d"
)

var (
	gemBagFields = []rewardbook.Field{
		{Key: "item", Label: "Túi", Kind: rewardbook.KindItem, Low: firstGemBag, High: lastGemBag, Whole: true},
		rewardbook.Number("group", "Nhóm quà 3-", 1, 99_999),
	}
	gemBags = rewardbook.New(rewardbook.Table{
		Key: "gem_bags", Group: rewardbook.GroupEvent, Title: "Quảng Trường Kỳ Thạch: ruột 16 túi quà", Fields: gemBagFields,
		Note: "Mỗi dòng là một nhóm quà trong túi, mỗi nhóm cho 1 món. Món, số lượng và tỉ lệ của từng nhóm sửa ở nhóm quà có mã 3- và số này.",
		Rows: rewardbook.Rows(gemBagFields,
			[]float64{4698, 1522},
			[]float64{4699, 1522}, []float64{4699, 1521},
			[]float64{4700, 1523},
			[]float64{4701, 1523}, []float64{4701, 1520},
			[]float64{4702, 1524},
			[]float64{4703, 1524}, []float64{4703, 1519},
			[]float64{4704, 1525}, []float64{4704, 1519},
			[]float64{4705, 1525}, []float64{4705, 1531}, []float64{4705, 1546},
			[]float64{4706, 1525}, []float64{4706, 1533}, []float64{4706, 1547},
			[]float64{4707, 1525}, []float64{4707, 1532}, []float64{4707, 1548},
			[]float64{4693, 1531},
			[]float64{4694, 1533},
			[]float64{4695, 1532}, []float64{4695, 1549},
			[]float64{4696, 1534}, []float64{4696, 1550},
			[]float64{4697, 1536}, []float64{4697, 1551},
			[]float64{4708, 1545},
		),
	})
)

func isGemBag(itemID int) bool { return itemID >= firstGemBag && itemID <= lastGemBag }

func gemBagGroups(itemID int) []string {
	groups := []string{}
	for _, row := range gemBags.Where("item", itemID) {
		groups = append(groups, fmt.Sprintf(gemGroup, row.Int("group")))
	}
	return groups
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
	if len(groups) == 0 {
		return nil, pkgerrors.ErrCannotUseItem
	}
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
