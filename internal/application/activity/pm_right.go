// Whether a character's VIP level holds one of the rights of the original table (TBL_PM_RIGHT).
package activity

import "context"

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
