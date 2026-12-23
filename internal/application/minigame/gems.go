// Open-sourced by BaoLT

// Alchemist: swap two gems to line up three or more of a colour. The board has twelve rows of six; the
// upper six are hidden and fall in from above. The client also counts the last hidden row for upright
// lines, so it counts here too. A bomb takes the eight cells around it, and a doubled gem doubles its line.
package minigame

import (
	"context"
	"slices"
)

const (
	gemsKey      = "gems"
	gemColumns   = 6
	gemRows      = 12
	gemHidden    = 6
	gemKinds     = 5
	gemMoves     = 20
	GemMoveGold  = 10
	gemBombOdds  = 30
	gemTwiceOdds = 20
	gemLine      = 3
	gemFullScore = 150
	gemsFullMark = 100
	gemSettles   = 50
)

type Gem struct {
	Kind  int  `json:"k"`
	Bomb  bool `json:"b,omitempty"`
	Twice bool `json:"t,omitempty"`
}

type Gems struct {
	Board  []Gem `json:"board"`
	Left   int   `json:"left"`
	Points int   `json:"points"`
	Done   bool  `json:"done"`
}

type GemStep struct {
	Board   []Gem
	Removed []int
	Points  int
}

func (g Gems) Score() int { return min(gemsFullMark, g.Points*gemsFullMark/gemFullScore) }

func gemLines(board []Gem) [][]int {
	lines := [][]int{}
	collect := func(first, step, length int) {
		run := []int{first}
		for i := 1; i <= length; i++ {
			cell := first + i*step
			if i < length && board[cell].Kind == board[run[0]].Kind {
				run = append(run, cell)
				continue
			}
			if len(run) >= gemLine {
				lines = append(lines, run)
			}
			run = []int{cell}
		}
	}
	for row := gemHidden; row < gemRows; row++ {
		collect(row*gemColumns, 1, gemColumns)
	}
	for column := range gemColumns {
		collect((gemHidden-1)*gemColumns+column, gemColumns, gemRows-gemHidden+1)
	}
	return lines
}

func (s *Service) newGem() Gem {
	return Gem{Kind: s.roll(gemKinds), Bomb: s.roll(gemBombOdds) == 0, Twice: s.roll(gemTwiceOdds) == 0}
}

func (s *Service) newGems() []Gem {
	board := make([]Gem, gemRows*gemColumns)
	for i := range board {
		board[i] = s.newGem()
	}
	for range gemSettles {
		lines := gemLines(board)
		if len(lines) == 0 {
			break
		}
		for _, line := range lines {
			cell := line[len(line)/2]
			board[cell].Kind = (board[cell].Kind + 1 + s.roll(gemKinds-1)) % gemKinds
		}
	}
	return board
}

func (s *Service) burst(board []Gem, lines [][]int) GemStep {
	gone := map[int]bool{}
	points := 0
	for _, line := range lines {
		worth := len(line)
		for _, cell := range line {
			gone[cell] = true
			if board[cell].Twice {
				worth = len(line) * 2
			}
		}
		points += worth
	}
	queue := []int{}
	for cell := range gone {
		queue = append(queue, cell)
	}
	for i := 0; i < len(queue); i++ {
		if !board[queue[i]].Bomb {
			continue
		}
		row, column := queue[i]/gemColumns, queue[i]%gemColumns
		for r := max(gemHidden, row-1); r <= min(gemRows-1, row+1); r++ {
			for c := max(0, column-1); c <= min(gemColumns-1, column+1); c++ {
				if cell := r*gemColumns + c; !gone[cell] {
					gone[cell] = true
					points++
					queue = append(queue, cell)
				}
			}
		}
	}
	slices.Sort(queue)
	return GemStep{Board: s.fall(board, gone), Removed: queue, Points: points}
}

func (s *Service) fall(board []Gem, gone map[int]bool) []Gem {
	next := make([]Gem, len(board))
	for column := range gemColumns {
		to := gemRows - 1
		for row := gemRows - 1; row >= 0; row-- {
			if cell := row*gemColumns + column; !gone[cell] {
				next[to*gemColumns+column] = board[cell]
				to--
			}
		}
		for ; to >= 0; to-- {
			next[to*gemColumns+column] = s.newGem()
		}
	}
	return next
}

func (s *Service) changeGems(ctx context.Context, charID int64, edit func(*Gems) error) (Gems, error) {
	return change(ctx, s, charID, gemsKey, func(g *Gems) error {
		if len(g.Board) == 0 {
			g.Board, g.Left = s.newGems(), gemMoves
		}
		return edit(g)
	})
}

func (s *Service) playGems(ctx context.Context, charID int64, edit func(*Gems) error) (Gems, error) {
	return s.changeGems(ctx, charID, func(g *Gems) error {
		if g.Done {
			return ErrFinished
		}
		return edit(g)
	})
}

func (s *Service) Gems(ctx context.Context, charID int64) (Gems, error) {
	return s.changeGems(ctx, charID, func(*Gems) error { return nil })
}

func (s *Service) SwapGems(ctx context.Context, charID int64, a, b int) (Gems, []GemStep, error) {
	steps := []GemStep{}
	gems, err := s.playGems(ctx, charID, func(g *Gems) error {
		if g.Left <= 0 {
			return ErrNoPlays
		}
		if min(a, b) < gemHidden*gemColumns || max(a, b) >= len(g.Board) || !besides(a, b, gemColumns) {
			return ErrMove
		}
		board := slices.Clone(g.Board)
		board[a], board[b] = board[b], board[a]
		for range gemSettles {
			lines := gemLines(board)
			if len(lines) == 0 {
				break
			}
			step := s.burst(board, lines)
			g.Points += step.Points
			step.Points = g.Points
			board = step.Board
			steps = append(steps, step)
		}
		if len(steps) == 0 {
			return ErrMove
		}
		g.Board = board
		g.Left--
		return nil
	})
	return gems, steps, err
}

func (s *Service) MixGems(ctx context.Context, charID int64) (Gems, error) {
	return s.playGems(ctx, charID, func(g *Gems) error {
		if g.Left <= 0 {
			return ErrNoPlays
		}
		g.Left--
		g.Board = s.newGems()
		return nil
	})
}

func (s *Service) AddGemMove(ctx context.Context, charID int64) (Gems, error) {
	return s.playGems(ctx, charID, func(g *Gems) error {
		g.Left++
		return nil
	})
}

func (s *Service) FinishGems(ctx context.Context, charID int64) (Gems, error) {
	return s.playGems(ctx, charID, func(g *Gems) error {
		if g.Left > 0 {
			return ErrMove
		}
		g.Done = true
		return nil
	})
}
