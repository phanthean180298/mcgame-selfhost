// What the guild store holds and who may move it. The leader always may; other ranks by the setting "canSlot".
package guild

import (
	"context"
	"fmt"

	domainguild "mcgame-server/internal/domain/guild"
)

const storeRight = "canSlot"

func (s *Service) StoreSlots(ctx context.Context, guildID int64) ([]*domainguild.GuildWarehouseSlot, error) {
	return s.repo.ListWarehouseSlots(ctx, guildID)
}

func (s *Service) MayManageStore(ctx context.Context, guildID int64, member *domainguild.GuildMember) (bool, error) {
	if member == nil {
		return false, nil
	}
	if member.IsLeader() {
		return true, nil
	}
	settings, err := s.repo.LoadRankSettings(ctx, guildID)
	if err != nil {
		return false, fmt.Errorf("failed to load guild rank settings: %w", err)
	}
	if len(settings) == 0 {
		settings = DefaultRankSettings()
	}
	for _, setting := range settings {
		if numberOf(setting["rank"]) == member.Rank {
			return numberOf(setting[storeRight]) > 0, nil
		}
	}
	return false, nil
}

func numberOf(value interface{}) int {
	switch number := value.(type) {
	case int:
		return number
	case float64:
		return int(number)
	}
	return 0
}
