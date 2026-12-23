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

type gemField struct{ columns, rows, hidden, worth int }

var alchemistField = gemField{columns: gemColumns, rows: gemRows, hidden: gemHidden, worth: 1}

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

func (f gemField) lines(board []Gem) [][]int {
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
	for row := f.hidden; row < f.rows; row++ {
		collect(row*f.columns, 1, f.columns)
	}
	for column := range f.columns {
		collect((f.hidden-1)*f.columns+column, f.columns, f.rows-f.hidden+1)
	}
	return lines
}

func (s *Service) newGem() Gem {
	return Gem{Kind: s.roll(gemKinds), Bomb: s.roll(gemBombOdds) == 0, Twice: s.roll(gemTwiceOdds) == 0}
}

func (s *Service) newGems(f gemField) []Gem {
	board := make([]Gem, f.rows*f.columns)
	for i := range board {
		board[i] = s.newGem()
	}
	for range gemSettles {
		lines := f.lines(board)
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

func (s *Service) burst(f gemField, board []Gem, lines [][]int) GemStep {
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
		row, column := queue[i]/f.columns, queue[i]%f.columns
		for r := max(f.hidden, row-1); r <= min(f.rows-1, row+1); r++ {
			for c := max(0, column-1); c <= min(f.columns-1, column+1); c++ {
				if cell := r*f.columns + c; !gone[cell] {
					gone[cell] = true
					points++
					queue = append(queue, cell)
				}
			}
		}
	}
	slices.Sort(queue)
	return GemStep{Board: s.fall(f, board, gone), Removed: queue, Points: points * f.worth}
}

func (s *Service) fall(f gemField, board []Gem, gone map[int]bool) []Gem {
	next := make([]Gem, len(board))
	for column := range f.columns {
		to := f.rows - 1
		for row := f.rows - 1; row >= 0; row-- {
			if cell := row*f.columns + column; !gone[cell] {
				next[to*f.columns+column] = board[cell]
				to--
			}
		}
		for ; to >= 0; to-- {
			next[to*f.columns+column] = s.newGem()
		}
	}
	return next
}

func (s *Service) swapOn(f gemField, before []Gem, a, b, points int) ([]Gem, []GemStep, int, error) {
	if min(a, b) < f.hidden*f.columns || max(a, b) >= len(before) || !besides(a, b, f.columns) {
		return nil, nil, 0, ErrMove
	}
	board := slices.Clone(before)
	board[a], board[b] = board[b], board[a]
	steps := []GemStep{}
	for range gemSettles {
		lines := f.lines(board)
		if len(lines) == 0 {
			break
		}
		step := s.burst(f, board, lines)
		points += step.Points
		step.Points = points
		board = step.Board
		steps = append(steps, step)
	}
	if len(steps) == 0 {
		return nil, nil, 0, ErrMove
	}
	return board, steps, points, nil
}

func (s *Service) changeGems(ctx context.Context, charID int64, edit func(*Gems) error) (Gems, error) {
	return change(ctx, s, charID, gemsKey, func(g *Gems) error {
		if len(g.Board) == 0 {
			g.Board, g.Left = s.newGems(alchemistField), gemMoves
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
	var steps []GemStep
	gems, err := s.playGems(ctx, charID, func(g *Gems) error {
		if g.Left <= 0 {
			return ErrNoPlays
		}
		board, moved, points, err := s.swapOn(alchemistField, g.Board, a, b, g.Points)
		if err != nil {
			return err
		}
		g.Board, g.Points, steps = board, points, moved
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
		g.Board = s.newGems(alchemistField)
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
