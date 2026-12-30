// The quests of the merchant guild in the cities: one material and some activity points ("điểm năng nổ") for
// Kim Phiếu. The table keeps the numbers of the original; materialExchangeTimes is the only place that raises the
// Kim Phiếu (asked by Phan on 30 December 2026). client-web reads the factor from this file when it packs the quests
// (tools/pack/quests.ts), so window and payment stay equal. The points are spent before the material is taken and come
// back when that fails. Other quests that name a price (rt, rn) are not charged here.
package quest

import (
	"context"
	"errors"
	"fmt"
	"strings"

	"mcgame-server/internal/gamedata/models"
	"mcgame-server/internal/gamedata/predef"

	"go.uber.org/zap"
)

const (
	materialExchangeTimes = 10
	moneyTypeGoldBind     = 3
	priceTypeActivity     = 13
	exchangeWords         = "đổi lấy %d kim phiếu"
)

var (
	ErrNoActivityPoints     = errors.New("Điểm Năng Nổ không đủ.")
	errActivityPointsClosed = errors.New("activity points are not connected")
)

type ActivityPoints interface {
	SpendPoints(ctx context.Context, charID int64, points int) (bool, error)
	ReturnPoints(ctx context.Context, charID int64, points int) error
}

func (s *Service) SetActivityPoints(points ActivityPoints) {
	s.activityPoints = points
}

func isMaterialExchange(tpl *models.QuestTemplate) bool {
	return tpl != nil && int(tpl.Type) == predef.QuestTypeDaily &&
		int(tpl.MoneyType) == moneyTypeGoldBind && int(tpl.Rt) == priceTypeActivity && tpl.Rn > 0
}

func moneyOf(tpl *models.QuestTemplate) float64 {
	if isMaterialExchange(tpl) {
		return tpl.MoneyNum * materialExchangeTimes
	}
	return tpl.MoneyNum
}

func startTextOf(tpl *models.QuestTemplate) string {
	if !isMaterialExchange(tpl) {
		return tpl.StartText
	}
	return strings.Replace(tpl.StartText, fmt.Sprintf(exchangeWords, int(tpl.MoneyNum)), fmt.Sprintf(exchangeWords, int(moneyOf(tpl))), 1)
}

func (s *Service) spendExchangePoints(ctx context.Context, charID int64, questID int) (func(), error) {
	nothing := func() {}
	if s.gameDataManager == nil {
		return nothing, nil
	}
	tpl := s.gameDataManager.GetQuest(questID)
	if !isMaterialExchange(tpl) {
		return nothing, nil
	}
	if s.activityPoints == nil {
		return nothing, errActivityPointsClosed
	}
	points := int(tpl.Rn)
	paid, err := s.activityPoints.SpendPoints(ctx, charID, points)
	if err != nil {
		return nothing, err
	}
	if !paid {
		return nothing, ErrNoActivityPoints
	}
	return func() {
		if err := s.activityPoints.ReturnPoints(ctx, charID, points); err != nil {
			s.logger.Error("activity points of a failed exchange not returned",
				zap.Int64("character_id", charID), zap.Int("quest_id", questID), zap.Int("points", points), zap.Error(err))
		}
	}, nil
}
