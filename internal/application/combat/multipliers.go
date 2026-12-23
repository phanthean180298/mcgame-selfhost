// Reward multipliers set in the dashboard. They apply to battle rewards only: experience, bound
// silver of a kill, and the drop rate and currency amount of loot tables. A value outside
// 0..maxMultiplier counts as 1, so a typing mistake cannot flood the economy.
package combat

import "math"

const (
	maxMultiplier = 20.0
	maxLootRate   = 50000
)

type RewardMultipliers interface {
	ExpMultiplier() float64
	DropMultiplier() float64
	GoldMultiplier() float64
}

func (s *Service) SetRewardMultipliers(multipliers RewardMultipliers) {
	s.multipliers = multipliers
}

func scaleReward(amount int64, multiplier float64) int64 {
	if math.IsNaN(multiplier) || multiplier < 0 || multiplier > maxMultiplier {
		return amount
	}
	return int64(math.Round(float64(amount) * multiplier))
}

func (s *Service) scaleExp(amount int64) int64 {
	if s.multipliers == nil {
		return amount
	}
	return scaleReward(amount, s.multipliers.ExpMultiplier())
}

func (s *Service) scaleGold(amount int64) int64 {
	if s.multipliers == nil {
		return amount
	}
	return scaleReward(amount, s.multipliers.GoldMultiplier())
}

func (s *Service) scaleDropRate(rate int) int {
	if s.multipliers == nil {
		return rate
	}
	return int(min(scaleReward(int64(rate), s.multipliers.DropMultiplier()), maxLootRate))
}
