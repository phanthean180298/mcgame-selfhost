// Open-sourced by BaoLT

// Crystal cards: five cards from six pictures. The first swap of a hand is free, each later one costs
// five gold more. Hand values and the level bonus are the ones the client shows.
package minigame

import (
	"context"
	"math"
	"slices"
)

const (
	CardLevel      = 80
	cardKey        = "crystalCards"
	handSize       = 5
	cardFaces      = 6
	cardFree       = 5
	cardMax        = 10
	cardMaxPerVIP  = 5
	cardSwapGold   = 5
	cardPlayGold   = 20
	cardPlayGoldUp = 5
	cardPlayGoldTo = 40
)

var handPoints = [...]float64{0, 144000, 90000, 54000, 30000, 18000, 12000, 7200, 3600, 600}

type Cards struct {
	Used  int   `json:"used"`
	Added int   `json:"added"`
	Hand  []int `json:"hand"`
	Swaps int   `json:"swaps"`
}

func (c Cards) Max() int { return cardFree + c.Added }

func (c Cards) SwapPrice() int { return c.Swaps * cardSwapGold }

func (c Cards) PlayPrice() int { return min(cardPlayGold+c.Added*cardPlayGoldUp, cardPlayGoldTo) }

func HandType(hand []int) int {
	sorted := slices.Sorted(slices.Values(hand))
	counts := map[int]int{}
	most := 0
	for _, card := range sorted {
		counts[card]++
		most = max(most, counts[card])
	}
	kinds := slices.Compact(slices.Clone(sorted))
	switch len(kinds) {
	case 1:
		return 1
	case 2:
		if most == 4 {
			return 3
		}
		return 4
	case 3:
		if most == 3 {
			return 6
		}
		return 7
	case 4:
		if kinds[3]-kinds[0] == 3 {
			return 5
		}
		return 8
	}
	if kinds[4]-kinds[0] == 4 {
		return 2
	}
	if kinds[3]-kinds[0] == 3 || kinds[4]-kinds[1] == 3 {
		return 5
	}
	return 9
}

func HandValue(hand []int, level int) int {
	return int(math.Ceil(handPoints[HandType(hand)] * (1 + float64(level-60)*0.0125) / 2))
}

func (s *Service) Cards(ctx context.Context, charID int64) (Cards, error) {
	return read[Cards](ctx, s, charID, cardKey)
}

func (s *Service) DealCards(ctx context.Context, charID int64, level int) (Cards, error) {
	return change(ctx, s, charID, cardKey, func(c *Cards) error {
		switch {
		case level < CardLevel:
			return ErrLevel
		case len(c.Hand) > 0:
			return ErrUnclaimed
		case c.Used >= c.Max():
			return ErrNoPlays
		}
		c.Used++
		c.Swaps = 0
		c.Hand = make([]int, handSize)
		for i := range c.Hand {
			c.Hand[i] = s.roll(cardFaces) + 1
		}
		return nil
	})
}

func (s *Service) SwapCards(ctx context.Context, charID int64, chosen [handSize]bool, paid int) (Cards, error) {
	return change(ctx, s, charID, cardKey, func(c *Cards) error {
		switch {
		case len(c.Hand) != handSize:
			return ErrFinished
		case chosen == [handSize]bool{}:
			return ErrMove
		case c.SwapPrice() != paid:
			return ErrPrice
		}
		c.Swaps++
		for i, swap := range chosen {
			if swap {
				c.Hand[i] = s.roll(cardFaces) + 1
			}
		}
		return nil
	})
}

func (s *Service) AddCardPlay(ctx context.Context, charID int64, vip, paid int) (Cards, error) {
	return change(ctx, s, charID, cardKey, func(c *Cards) error {
		if c.Max() >= cardMax+vip*cardMaxPerVIP {
			return ErrTopPlays
		}
		if c.PlayPrice() != paid {
			return ErrPrice
		}
		c.Added++
		return nil
	})
}

func (s *Service) TakeCards(ctx context.Context, charID int64, level int) (int, error) {
	value := 0
	_, err := change(ctx, s, charID, cardKey, func(c *Cards) error {
		if len(c.Hand) != handSize {
			return ErrNoAward
		}
		value = HandValue(c.Hand, level)
		c.Hand, c.Swaps = nil, 0
		return nil
	})
	if err != nil {
		return 0, err
	}
	return value, nil
}
