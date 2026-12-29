// What guild events give a member and take from the guild. The contribution stands both on the character and in the
// member list of the guild, so both are raised.
package guild

import (
	"context"
	"fmt"

	domainguild "mcgame-server/internal/domain/guild"
)

func (s *Service) RewardMember(ctx context.Context, guildID, characterID, contribution int64) error {
	char, err := s.charSvc.GetByID(ctx, characterID)
	if err != nil {
		return fmt.Errorf("failed to get character: %w", err)
	}
	if char == nil {
		return ErrNotInGuild
	}
	char.GuildContrib += int(contribution)
	if err := s.charSvc.Update(ctx, char); err != nil {
		return fmt.Errorf("failed to save contribution: %w", err)
	}
	return s.addIncome(ctx, guildID, characterID, domainguild.Income{Contribution: contribution, Reason: "bandits"})
}

func (s *Service) LoseFunds(ctx context.Context, guildID, amount int64) (int64, error) {
	return s.repo.TakeFunds(ctx, guildID, amount, "bandits")
}
