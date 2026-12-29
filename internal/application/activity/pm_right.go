// Whether a character's VIP level holds one of the rights of the original table (TBL_PM_RIGHT), and how much it gives.
package activity

import (
	"context"

	"mcgame-server/internal/gamedata/models"
)

func (s *PremiumService) HasRight(ctx context.Context, characterID int64, rightID int) (bool, error) {
	if s.gameData == nil {
		return false, nil
	}
	right := s.gameData.GetPmRight(rightID)
	if right == nil {
		return false, nil
	}
	state, err := s.GetPMState(ctx, characterID)
	if err != nil {
		return false, err
	}
	return state.PMLevel > 0 && pmFindbackRightEnabledForLevel(right, state.PMLevel), nil
}

func rightValue(right *models.PmRightTemplate, level int) int {
	values := []float64{
		0, right.Value1, right.Value2, right.Value3, right.Value4, right.Value5,
		right.Value6, right.Value7, right.Value8, right.Value9,
	}
	if level < 0 || level >= len(values) {
		return 0
	}
	return int(values[level])
}
