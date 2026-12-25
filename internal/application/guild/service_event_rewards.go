// What guild events give a member and take from the guild. The contribution stands both on the character and in the
// member list of the guild, so both are raised.
package guild

import (
	"context"
	"fmt"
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
	if err := s.repo.AddMemberContribution(ctx, guildID, characterID, contribution, 0, contribution); err != nil {
		return fmt.Errorf("failed to update guild member contribution: %w", err)
	}
	return nil
}

func (s *Service) LoseFunds(ctx context.Context, guildID, amount int64) (int64, error) {
	g, err := s.repo.GetByID(ctx, guildID)
	if err != nil {
		return 0, fmt.Errorf("failed to get guild: %w", err)
	}
	if g == nil {
		return 0, ErrGuildNotFound
	}
	lost := min(max(g.Funds, 0), amount)
	g.Funds -= lost
	if err := s.repo.Update(ctx, g); err != nil {
		return 0, fmt.Errorf("failed to update guild funds: %w", err)
	}
	return lost, nil
}
