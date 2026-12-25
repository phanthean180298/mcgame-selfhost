// Gives back energy (actpoint) from a medicine: a fixed amount or a share of the limit, never above the limit.
package farm

import (
	"context"
	"fmt"
	"time"
)

func (s *MagicEstateService) RestoreActpoint(ctx context.Context, characterID int64, level, amount, percent int) (int, bool, error) {
	if s.estateRepo == nil {
		return 0, false, nil
	}
	profile, err := s.estateRepo.FindByCharacter(ctx, characterID)
	if err != nil {
		return 0, false, fmt.Errorf("load energy: %w", err)
	}
	if profile == nil {
		return 0, false, nil
	}
	profile.Normalize(level, time.Now())
	if profile.Actpoint >= profile.MaxActpoint {
		return profile.Actpoint, false, nil
	}
	profile.Actpoint = min(profile.Actpoint+amount+profile.MaxActpoint*percent/100, profile.MaxActpoint)
	if err := s.estateRepo.Upsert(ctx, profile); err != nil {
		return 0, false, fmt.Errorf("save energy: %w", err)
	}
	return profile.Actpoint, true, nil
}
