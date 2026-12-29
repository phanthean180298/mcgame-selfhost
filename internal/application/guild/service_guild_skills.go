// Open-sourced by BaoLT

package guild

import (
	"context"
	"fmt"
)

func (s *Service) GetGuildSkillData(ctx context.Context, guildID int64) (map[string]interface{}, error) {
	skillIDs, err := s.repo.GetGuildSkillIDs(ctx, guildID)
	if err != nil {
		return nil, fmt.Errorf("failed to list guild skills: %w", err)
	}

	result := map[string]interface{}{}
	for _, skillID := range skillIDs {
		result[fmt.Sprintf("%d", skillID)] = 1
	}

	return result, nil
}

func (s *Service) LoadGuildWarehouse(ctx context.Context, guildID int64) (map[string]interface{}, error) {
	slots, err := s.repo.ListWarehouseSlots(ctx, guildID)
	if err != nil {
		return nil, fmt.Errorf("failed to list guild warehouse slots: %w", err)
	}

	result := map[string]interface{}{}
	for _, slot := range slots {
		if slot == nil {
			continue
		}
		result[fmt.Sprintf("%d", slot.ID)] = slot.ToDTO()
	}

	return result, nil
}
