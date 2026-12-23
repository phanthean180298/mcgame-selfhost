// Open-sourced by BaoLT

// Nine Palaces: a sliding puzzle. Tile 8 is the crown, the empty place. The start is made by sliding
// from the solved board, so it can always be solved.
package minigame

import (
	"context"
	"slices"
)

const (
	slideKey      = "slide"
	slideMoves    = 30
	SlideMoveGold = 10
	slideBought   = 5
	slideMixes    = 40
	slideCrown    = 8
	slideTileMark = 10
	slideFullMark = 100
	slideSide     = 3
)

type Slide struct {
	Tiles []int `json:"tiles"`
	Left  int   `json:"left"`
	Done  bool  `json:"done"`
}

func (b Slide) Score() int {
	right := 0
	for place, tile := range b.Tiles {
		if tile == place && tile != slideCrown {
			right++
		}
	}
	if right == slideCrown {
		return slideFullMark
	}
	return right * slideTileMark
}

func besides(a, b, side int) bool {
	rows, columns := a/side-b/side, a%side-b%side
	return rows*rows+columns*columns == 1
}

func (s *Service) newSlide() []int {
	tiles := make([]int, slideSide*slideSide)
	for i := range tiles {
		tiles[i] = i
	}
	crown, before := slideCrown, -1
	for range slideMixes {
		options := []int{}
		for place := range tiles {
			if place != before && besides(place, crown, slideSide) {
				options = append(options, place)
			}
		}
		next := options[s.roll(len(options))]
		tiles[crown], tiles[next] = tiles[next], tiles[crown]
		crown, before = next, crown
	}
	return tiles
}

func (s *Service) changeSlide(ctx context.Context, charID int64, edit func(*Slide) error) (Slide, error) {
	return change(ctx, s, charID, slideKey, func(b *Slide) error {
		if len(b.Tiles) == 0 {
			b.Tiles, b.Left = s.newSlide(), slideMoves
		}
		return edit(b)
	})
}

func (s *Service) Slide(ctx context.Context, charID int64) (Slide, error) {
	return s.changeSlide(ctx, charID, func(*Slide) error { return nil })
}

func (s *Service) MoveTile(ctx context.Context, charID int64, place int) (board Slide, tile int, err error) {
	board, err = s.changeSlide(ctx, charID, func(b *Slide) error {
		if b.Done {
			return ErrFinished
		}
		if b.Left <= 0 {
			return ErrNoPlays
		}
		crown := slices.Index(b.Tiles, slideCrown)
		if place < 0 || place >= len(b.Tiles) || !besides(place, crown, slideSide) {
			return ErrMove
		}
		tile = b.Tiles[place]
		b.Tiles[place], b.Tiles[crown] = slideCrown, tile
		b.Left--
		return nil
	})
	return board, tile, err
}

func (s *Service) AddSlideMoves(ctx context.Context, charID int64) (Slide, error) {
	return s.changeSlide(ctx, charID, func(b *Slide) error {
		if b.Done {
			return ErrFinished
		}
		b.Left += slideBought
		return nil
	})
}

func (s *Service) FinishSlide(ctx context.Context, charID int64) (Slide, error) {
	return s.changeSlide(ctx, charID, func(b *Slide) error {
		if b.Done {
			return ErrFinished
		}
		b.Done = true
		return nil
	})
}
