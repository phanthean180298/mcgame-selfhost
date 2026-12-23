// Open-sourced by BaoLT

// Beast Tamer: sixteen cards, eight pairs. Opening the first card of a pair spends a try.
package minigame

import "context"

const (
	pairsKey      = "pairs"
	pairsTries    = 10
	PairsTryGold  = 20
	pairsKinds    = 8
	pairsFullMark = 100
)

type Pairs struct {
	Cards []int  `json:"cards"`
	Open  []bool `json:"open"`
	Left  int    `json:"left"`
	First int    `json:"first"`
	Done  bool   `json:"done"`
}

func (p Pairs) Score() int {
	open := 0
	for _, shown := range p.Open {
		if shown {
			open++
		}
	}
	return open / 2 * pairsFullMark / pairsKinds
}

func (s *Service) shuffle(values []int) {
	for i := len(values) - 1; i > 0; i-- {
		j := s.roll(i + 1)
		values[i], values[j] = values[j], values[i]
	}
}

func (s *Service) changePairs(ctx context.Context, charID int64, edit func(*Pairs) error) (Pairs, error) {
	return change(ctx, s, charID, pairsKey, func(p *Pairs) error {
		if len(p.Cards) == 0 {
			for kind := range pairsKinds {
				p.Cards = append(p.Cards, kind, kind)
			}
			s.shuffle(p.Cards)
			p.Open = make([]bool, len(p.Cards))
			p.Left, p.First = pairsTries, -1
		}
		return edit(p)
	})
}

func (s *Service) Pairs(ctx context.Context, charID int64) (Pairs, error) {
	return s.changePairs(ctx, charID, func(*Pairs) error { return nil })
}

func (p *Pairs) closed(card int) error {
	if p.Done {
		return ErrFinished
	}
	if card < 0 || card >= len(p.Cards) || p.Open[card] {
		return ErrMove
	}
	return nil
}

func (s *Service) FirstOfPair(ctx context.Context, charID int64, card int) (Pairs, error) {
	return s.changePairs(ctx, charID, func(p *Pairs) error {
		if err := p.closed(card); err != nil {
			return err
		}
		if p.Left <= 0 {
			return ErrNoPlays
		}
		p.Left--
		p.First = card
		return nil
	})
}

func (s *Service) SecondOfPair(ctx context.Context, charID int64, first, second int) (Pairs, bool, error) {
	match := false
	pairs, err := s.changePairs(ctx, charID, func(p *Pairs) error {
		if err := p.closed(second); err != nil {
			return err
		}
		if p.First != first || first == second || first < 0 {
			return ErrMove
		}
		p.First = -1
		match = p.Cards[first] == p.Cards[second]
		if match {
			p.Open[first], p.Open[second] = true, true
		}
		return nil
	})
	return pairs, match && err == nil, err
}

func (s *Service) AddPairsTry(ctx context.Context, charID int64) (Pairs, error) {
	return s.changePairs(ctx, charID, func(p *Pairs) error {
		if p.Done {
			return ErrFinished
		}
		p.Left++
		return nil
	})
}

func (s *Service) FinishPairs(ctx context.Context, charID int64) (Pairs, error) {
	return s.changePairs(ctx, charID, func(p *Pairs) error {
		if p.Done {
			return ErrFinished
		}
		p.Done = true
		return nil
	})
}
