// Open-sourced by BaoLT

// Weighing master: put up to ten stones on the scale to come close to the target. Eight kinds always
// weigh the same, the other three weigh something new each time.
package minigame

import "context"

const (
	stonesKey       = "stones"
	stonesOnScale   = 10
	stoneKinds      = 11
	stoneFixedKinds = 8
	stoneUnit       = 55
	stoneRandomTo   = 400
	stoneShovels    = 3
	StoneShovelGold = 20
	StonePeekGold   = 50
	stoneTargetFrom = 2000
	stoneTargetSize = 1000
	stoneFullMark   = 100
	stoneMarkStep   = 10
)

type Stones struct {
	Target   int   `json:"target"`
	Kinds    []int `json:"kinds"`
	Weights  []int `json:"weights"`
	Shovels  int   `json:"shovels"`
	Total    int   `json:"total"`
	Revealed bool  `json:"revealed"`
	Done     bool  `json:"done"`
}

func (b Stones) Weight() int {
	sum := 0
	for _, weight := range b.Weights {
		sum += weight
	}
	return sum
}

func (b Stones) Count() int {
	count := 0
	for _, kind := range b.Kinds {
		if kind > 0 {
			count++
		}
	}
	return count
}

func (b Stones) Score() int {
	gap := b.Weight() - b.Target
	return max(0, stoneFullMark-max(gap, -gap)/stoneMarkStep)
}

func (s *Service) changeStones(ctx context.Context, charID int64, edit func(*Stones) error) (Stones, error) {
	return change(ctx, s, charID, stonesKey, func(b *Stones) error {
		if b.Target == 0 {
			b.Target = stoneTargetFrom + s.roll(stoneTargetSize)
			b.Kinds, b.Weights = make([]int, stonesOnScale), make([]int, stonesOnScale)
			b.Shovels, b.Total = stoneShovels, stoneShovels
		}
		return edit(b)
	})
}

func (s *Service) playStones(ctx context.Context, charID int64, edit func(*Stones) error) (Stones, error) {
	return s.changeStones(ctx, charID, func(b *Stones) error {
		if b.Done {
			return ErrFinished
		}
		return edit(b)
	})
}

func (s *Service) Stones(ctx context.Context, charID int64) (Stones, error) {
	return s.changeStones(ctx, charID, func(*Stones) error { return nil })
}

func (s *Service) AddStone(ctx context.Context, charID int64, kind int) (Stones, error) {
	return s.playStones(ctx, charID, func(b *Stones) error {
		if kind < 1 || kind > stoneKinds {
			return ErrMove
		}
		for place, taken := range b.Kinds {
			if taken != 0 {
				continue
			}
			weight := kind * stoneUnit
			if kind > stoneFixedKinds {
				weight = 1 + s.roll(stoneRandomTo)
			}
			b.Kinds[place], b.Weights[place] = kind, weight
			return nil
		}
		return ErrMove
	})
}

func (s *Service) RemoveStone(ctx context.Context, charID int64, place int) (Stones, error) {
	return s.playStones(ctx, charID, func(b *Stones) error {
		if place < 1 || place > stonesOnScale || b.Kinds[place-1] == 0 {
			return ErrMove
		}
		if b.Shovels <= 0 {
			return ErrNoPlays
		}
		b.Shovels--
		b.Kinds[place-1], b.Weights[place-1] = 0, 0
		return nil
	})
}

func (s *Service) AddShovel(ctx context.Context, charID int64) (Stones, error) {
	return s.playStones(ctx, charID, func(b *Stones) error {
		b.Shovels++
		b.Total++
		return nil
	})
}

func (s *Service) PeekWeight(ctx context.Context, charID int64) (Stones, error) {
	return s.playStones(ctx, charID, func(b *Stones) error {
		if b.Revealed {
			return ErrMove
		}
		b.Revealed = true
		return nil
	})
}

func (s *Service) FinishStones(ctx context.Context, charID int64) (Stones, error) {
	return s.playStones(ctx, charID, func(b *Stones) error {
		b.Done = true
		return nil
	})
}
