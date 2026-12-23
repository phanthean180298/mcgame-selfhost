// Open-sourced by BaoLT

// Magic cube: a cross of five faces of nine cells. A row turns through left, middle and right, a column
// through top, middle and bottom, one cell at a time. The more cells of one colour in the middle, the better.
package minigame

import "context"

const (
	cubeKey       = "cube"
	cubeMoves     = 15
	CubeMoveGold  = 10
	CubePickGold  = 10
	CubeCellGold  = 100
	cubeColours   = 5
	cubeSide      = 3
	cubeFullMark  = 100
	cubeCellMark  = 10
	cubeTurnRow   = 0
	cubeTurnCol   = 1
	cubeBackwards = 0
)

type face [cubeSide][cubeSide]int

type Cube struct {
	Ready  bool `json:"ready"`
	Middle face `json:"middle"`
	Left   face `json:"left"`
	Right  face `json:"right"`
	Top    face `json:"top"`
	Bottom face `json:"bottom"`
	Spare  int  `json:"spare"`
	Moves  int  `json:"moves"`
	Total  int  `json:"total"`
	Done   bool `json:"done"`
}

func (c Cube) Score() int {
	counts := [cubeColours]int{}
	most := 0
	for _, row := range c.Middle {
		for _, colour := range row {
			counts[colour]++
			most = max(most, counts[colour])
		}
	}
	if most == cubeSide*cubeSide {
		return cubeFullMark
	}
	return most * cubeCellMark
}

func (c *Cube) ring(kind, line int) [cubeSide * cubeSide]*int {
	ring := [cubeSide * cubeSide]*int{}
	for i := range cubeSide {
		if kind == cubeTurnRow {
			ring[i], ring[i+3], ring[i+6] = &c.Left[line][i], &c.Middle[line][i], &c.Right[line][i]
		} else {
			ring[i], ring[i+3], ring[i+6] = &c.Top[i][line], &c.Middle[i][line], &c.Bottom[i][line]
		}
	}
	return ring
}

func (c *Cube) turn(kind, line, direction int) {
	ring := c.ring(kind, line)
	before := [len(ring)]int{}
	for i, cell := range ring {
		before[i] = *cell
	}
	shift := len(ring) - 1
	if direction == cubeBackwards {
		shift = 1
	}
	for i, cell := range ring {
		*cell = before[(i+shift)%len(ring)]
	}
}

func (s *Service) changeCube(ctx context.Context, charID int64, edit func(*Cube) error) (Cube, error) {
	return change(ctx, s, charID, cubeKey, func(c *Cube) error {
		if !c.Ready {
			colours := make([]int, 5*cubeSide*cubeSide)
			for i := range colours {
				colours[i] = i % cubeColours
			}
			s.shuffle(colours)
			for i, side := range []*face{&c.Middle, &c.Left, &c.Right, &c.Top, &c.Bottom} {
				for cell := range cubeSide * cubeSide {
					side[cell/cubeSide][cell%cubeSide] = colours[i*cubeSide*cubeSide+cell]
				}
			}
			c.Ready, c.Moves, c.Total, c.Spare = true, cubeMoves, cubeMoves, s.roll(cubeColours)
		}
		return edit(c)
	})
}

func (s *Service) playCube(ctx context.Context, charID int64, edit func(*Cube) error) (Cube, error) {
	return s.changeCube(ctx, charID, func(c *Cube) error {
		if c.Done {
			return ErrFinished
		}
		return edit(c)
	})
}

func (s *Service) Cube(ctx context.Context, charID int64) (Cube, error) {
	return s.changeCube(ctx, charID, func(*Cube) error { return nil })
}

func (s *Service) TurnCube(ctx context.Context, charID int64, kind, line, direction int) (Cube, error) {
	return s.playCube(ctx, charID, func(c *Cube) error {
		if kind < cubeTurnRow || kind > cubeTurnCol || line < 0 || line >= cubeSide || direction < 0 || direction > 1 {
			return ErrMove
		}
		if c.Moves <= 0 {
			return ErrNoPlays
		}
		c.Moves--
		c.turn(kind, line, direction)
		return nil
	})
}

func (s *Service) AddCubeMove(ctx context.Context, charID int64) (Cube, error) {
	return s.playCube(ctx, charID, func(c *Cube) error {
		c.Moves++
		c.Total++
		return nil
	})
}

func (s *Service) PickCubeSpare(ctx context.Context, charID int64) (Cube, error) {
	return s.playCube(ctx, charID, func(c *Cube) error {
		c.Spare = (c.Spare + 1 + s.roll(cubeColours-1)) % cubeColours
		return nil
	})
}

func (s *Service) SwapCubeCell(ctx context.Context, charID int64, row, column int) (Cube, error) {
	return s.playCube(ctx, charID, func(c *Cube) error {
		if row < 0 || row >= cubeSide || column < 0 || column >= cubeSide {
			return ErrMove
		}
		c.Middle[row][column], c.Spare = c.Spare, c.Middle[row][column]
		return nil
	})
}

func (s *Service) FinishCube(ctx context.Context, charID int64) (Cube, error) {
	return s.playCube(ctx, charID, func(c *Cube) error {
		c.Done = true
		return nil
	})
}
