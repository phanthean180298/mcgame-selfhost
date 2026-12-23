// Open-sourced by BaoLT

// Carrot farm: the rabbit starts bottom left and plants a carrot in every cell it enters. It never goes
// back onto a carrot, and needs dynamite to enter a cell with a rock.
package minigame

import "context"

const (
	farmKey       = "farm"
	farmSide      = 7
	farmRocks     = 8
	farmDynamite  = 3
	FarmBlastGold = 50
	farmCellMark  = 2
	farmSoil      = 0
	farmCarrot    = 1
	farmRock      = 2
	FarmReachable = 3
)

type Farm struct {
	Ready    bool                    `json:"ready"`
	Map      [farmSide][farmSide]int `json:"map"`
	Row      int                     `json:"row"`
	Column   int                     `json:"column"`
	Facing   int                     `json:"facing"`
	Dynamite int                     `json:"dynamite"`
	Total    int                     `json:"total"`
	Done     bool                    `json:"done"`
}

func (f Farm) Score() int {
	carrots := 0
	for _, row := range f.Map {
		for _, cell := range row {
			if cell == farmCarrot {
				carrots++
			}
		}
	}
	return carrots * farmCellMark
}

func (f Farm) reaches(row, column int) bool {
	if row < 0 || row >= farmSide || column < 0 || column >= farmSide {
		return false
	}
	rows, columns := row-f.Row, column-f.Column
	return rows*rows+columns*columns == 1
}

func (f Farm) Shown() [][]int {
	shown := make([][]int, farmSide)
	for row := range shown {
		shown[row] = make([]int, farmSide)
		for column, cell := range f.Map[row] {
			if cell == farmSoil && !f.Done && f.reaches(row, column) {
				cell = FarmReachable
			}
			shown[row][column] = cell
		}
	}
	return shown
}

func (f *Farm) enter(row, column int) {
	switch {
	case row < f.Row:
		f.Facing = 0
	case column > f.Column:
		f.Facing = 1
	case row > f.Row:
		f.Facing = 2
	default:
		f.Facing = 3
	}
	f.Row, f.Column = row, column
	f.Map[row][column] = farmCarrot
}

func (s *Service) changeFarm(ctx context.Context, charID int64, edit func(*Farm) error) (Farm, error) {
	return change(ctx, s, charID, farmKey, func(f *Farm) error {
		if !f.Ready {
			f.Ready, f.Row, f.Dynamite, f.Total = true, farmSide-1, farmDynamite, farmDynamite
			f.Map[f.Row][f.Column] = farmCarrot
			for range farmRocks {
				cell := s.roll(farmSide * farmSide)
				if f.Map[cell/farmSide][cell%farmSide] == farmSoil {
					f.Map[cell/farmSide][cell%farmSide] = farmRock
				}
			}
		}
		return edit(f)
	})
}

func (s *Service) playFarm(ctx context.Context, charID int64, edit func(*Farm) error) (Farm, error) {
	return s.changeFarm(ctx, charID, func(f *Farm) error {
		if f.Done {
			return ErrFinished
		}
		return edit(f)
	})
}

func (s *Service) Farm(ctx context.Context, charID int64) (Farm, error) {
	return s.changeFarm(ctx, charID, func(*Farm) error { return nil })
}

func (s *Service) PlantCarrot(ctx context.Context, charID int64, row, column int) (Farm, error) {
	return s.playFarm(ctx, charID, func(f *Farm) error {
		if !f.reaches(row, column) || f.Map[row][column] != farmSoil {
			return ErrMove
		}
		f.enter(row, column)
		return nil
	})
}

func (s *Service) BlastRock(ctx context.Context, charID int64, row, column int) (Farm, error) {
	return s.playFarm(ctx, charID, func(f *Farm) error {
		if !f.reaches(row, column) || f.Map[row][column] != farmRock {
			return ErrMove
		}
		if f.Dynamite <= 0 {
			return ErrNoPlays
		}
		f.Dynamite--
		f.enter(row, column)
		return nil
	})
}

func (s *Service) AddDynamite(ctx context.Context, charID int64) (Farm, error) {
	return s.playFarm(ctx, charID, func(f *Farm) error {
		f.Dynamite++
		f.Total++
		return nil
	})
}

func (s *Service) FinishFarm(ctx context.Context, charID int64) (Farm, error) {
	return s.playFarm(ctx, charID, func(f *Farm) error {
		f.Done = true
		return nil
	})
}
