// What a round of the guild quest brings the guild. The texts of the game promise guild experience, guild money and
// contribution but name no numbers, so these are our own: experience and money keep the ratio of the building costs,
// and fifteen rounds a day bring 38400 experience, 24000 silver and 6000 contribution.
package quest

import (
	"context"

	"mcgame-server/internal/domain/guild"

	"go.uber.org/zap"
)

const (
	guildRoundExperience   = 320
	guildRoundFunds        = 200
	guildRoundContribution = 50
	guildQuestReason       = "guild_quest"
)

func guildRoundIncome(round int) guild.Income {
	return guild.Income{
		Experience: guildRoundExperience * int64(round), Funds: guildRoundFunds * int64(round),
		Contribution: guildRoundContribution * int64(round), Reason: guildQuestReason,
	}
}

func sumIncome(one, two guild.Income) guild.Income {
	if two.Reason == "" {
		return one
	}
	return guild.Income{
		Experience: one.Experience + two.Experience, Funds: one.Funds + two.Funds,
		Contribution: one.Contribution + two.Contribution, Reason: two.Reason,
	}
}

func (s *Service) guildIncomeFor(ctx context.Context, characterID int64, income guild.Income) guild.Income {
	if income.Reason == "" || s.guildMembership == nil {
		return guild.Income{}
	}
	inGuild, err := s.guildMembership.IsInGuild(ctx, characterID)
	if err != nil {
		s.logger.Error("Guild income not paid, membership not read", zap.Int64("character_id", characterID), zap.Error(err))
		return guild.Income{}
	}
	if !inGuild {
		return guild.Income{}
	}
	return income
}

func (s *Service) payGuildIncome(ctx context.Context, characterID int64, income guild.Income) {
	if income.Reason == "" {
		return
	}
	if err := s.guildMembership.EarnForGuild(ctx, characterID, income); err != nil {
		s.logger.Error("Guild income not paid", zap.Int64("character_id", characterID), zap.Int64("exp", income.Experience),
			zap.Int64("funds", income.Funds), zap.Int64("contribution", income.Contribution), zap.Error(err))
	}
}
