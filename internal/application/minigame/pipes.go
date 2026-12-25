// Open-sourced by BaoLT

// Water pipes: fill a 6 by 6 field with the pipe that comes next, then let the water in from the
// tap above the fourth cell. Every cell the water reaches counts. The last pipe kind joins all four sides.
// The client never lets a player lay or change the pipe under the tap, so it lies there from the start. Its
// kind is not in the client: a straight one is our choice.
package minigame

import (
	"context"
	"slices"
)

const (
	pipesKey       = "pipes"
	pipesSide      = 6
	pipesCells     = pipesSide * pipesSide
	PipeSwapGold   = 20
	pipeCross      = 10
	pipeEmpty      = -1
	pipesFullMark  = 100
	sideTop        = 1
	sideRight      = 2
	sideBottom     = 4
	sideLeft       = 8
	pipesFirstCell = 3
	pipeUnderTap   = 0
)

var pipeSides = [...]int{
	sideTop | sideBottom, sideLeft | sideRight, sideTop | sideRight, sideTop | sideLeft,
	sideLeft | sideBottom, sideRight | sideBottom, sideTop | sideRight | sideBottom,
	sideLeft | sideRight | sideTop, sideTop | sideBottom | sideLeft, sideLeft | sideRight | sideBottom,
	sideTop | sideRight | sideBottom | sideLeft,
}

type Pipes struct {
	Cells []int `json:"cells"`
	Next  int   `json:"next"`
	Wet   []int `json:"wet"`
	Done  bool  `json:"done"`
}

func (p Pipes) Score() int { return len(p.Wet) * pipesFullMark / pipesCells }

func wetCells(cells []int) []int {
	wet := []int{}
	open := func(cell, side int) bool { return cells[cell] != pipeEmpty && pipeSides[cells[cell]]&side != 0 }
	if !open(pipesFirstCell, sideTop) {
		return wet
	}
	seen := make([]bool, len(cells))
	seen[pipesFirstCell] = true
	wet = append(wet, pipesFirstCell)
	for i := 0; i < len(wet); i++ {
		cell := wet[i]
		row, column := cell/pipesSide, cell%pipesSide
		for _, way := range []struct {
			inside            bool
			next, side, enter int
		}{
			{row > 0, cell - pipesSide, sideTop, sideBottom},
			{column < pipesSide-1, cell + 1, sideRight, sideLeft},
			{row < pipesSide-1, cell + pipesSide, sideBottom, sideTop},
			{column > 0, cell - 1, sideLeft, sideRight},
		} {
			if way.inside && !seen[way.next] && open(cell, way.side) && open(way.next, way.enter) {
				seen[way.next] = true
				wet = append(wet, way.next)
			}
		}
	}
	return wet
}

func (s *Service) changePipes(ctx context.Context, charID int64, edit func(*Pipes) error) (Pipes, error) {
	return change(ctx, s, charID, pipesKey, func(p *Pipes) error {
		if len(p.Cells) == 0 {
			p.Cells = slices.Repeat([]int{pipeEmpty}, pipesCells)
			p.Next = s.roll(pipeCross)
		}
		if p.Cells[pipesFirstCell] == pipeEmpty {
			p.Cells[pipesFirstCell] = pipeUnderTap
		}
		if p.Done {
			return ErrFinished
		}
		return edit(p)
	})
}

func (s *Service) Pipes(ctx context.Context, charID int64) (Pipes, error) {
	saved, err := read[Pipes](ctx, s, charID, pipesKey)
	if err != nil || saved.Done {
		return saved, err
	}
	return s.changePipes(ctx, charID, func(*Pipes) error { return nil })
}

func (s *Service) LayPipe(ctx context.Context, charID int64, cell int) (Pipes, error) {
	return s.changePipes(ctx, charID, func(p *Pipes) error {
		if cell < 0 || cell >= pipesCells || p.Cells[cell] != pipeEmpty {
			return ErrMove
		}
		p.Cells[cell] = p.Next
		p.Next = s.roll(pipeCross)
		return nil
	})
}

func (s *Service) SwapPipe(ctx context.Context, charID int64, cell int) (Pipes, error) {
	return s.changePipes(ctx, charID, func(p *Pipes) error {
		if cell < 0 || cell >= pipesCells || cell == pipesFirstCell || p.Cells[cell] == pipeEmpty || p.Cells[cell] == pipeCross {
			return ErrMove
		}
		p.Cells[cell] = pipeCross
		return nil
	})
}

func (s *Service) FinishPipes(ctx context.Context, charID int64) (Pipes, error) {
	return s.changePipes(ctx, charID, func(p *Pipes) error {
		if slices.Contains(p.Cells, pipeEmpty) {
			return ErrMove
		}
		p.Wet, p.Done = wetCells(p.Cells), true
		return nil
	})
}
