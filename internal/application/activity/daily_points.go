// Spending the activity points of today ("điểm năng nổ"). The check and the deduction are one statement, and the new
// sum goes to the window through the usual message of the activity book, with the count of the login task unchanged.
package activity

import (
	"context"
	"strconv"

	"go.uber.org/zap"
)

func (s *DailyActService) SpendPoints(ctx context.Context, charID int64, points int) (bool, error) {
	paid, err := s.repo.SpendPoints(ctx, charID, today(), points)
	if err != nil || !paid {
		return false, err
	}
	s.showPoints(ctx, charID, -points)
	return true, nil
}

func (s *DailyActService) ReturnPoints(ctx context.Context, charID int64, points int) error {
	if _, _, _, err := s.repo.IncrementTask(ctx, charID, today(), strconv.Itoa(DiaryLogin), 0, points); err != nil {
		return err
	}
	s.showPoints(ctx, charID, points)
	return nil
}

func (s *DailyActService) showPoints(ctx context.Context, charID int64, delta int) {
	record, err := s.repo.Get(ctx, charID, today())
	if err != nil {
		s.logger.Warn("activity points not shown", zap.Int64("character_id", charID), zap.Error(err))
		return
	}
	login := strconv.Itoa(DiaryLogin)
	s.broadcastUpdate(charID, login, record.TaskCount(login), record.VitalityPoints, delta)
}
