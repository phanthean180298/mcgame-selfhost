// Open-sourced by BaoLT

// Rules of the eight Magic Fair games, played with a seeded random source.
package minigame

import (
	"context"
	"errors"
	"math/rand/v2"
	"slices"
	"testing"
)

func seeded(seed uint64) *Service {
	source := rand.New(rand.NewPCG(seed, 1))
	return NewService(&memory{}, source.IntN)
}

func TestPairs(t *testing.T) {
	ctx, s := context.Background(), seeded(1)
	pairs, err := s.Pairs(ctx, 1)
	if err != nil {
		t.Fatal(err)
	}
	for kind := range pairsKinds {
		first := slices.Index(pairs.Cards, kind)
		second := first + 1 + slices.Index(pairs.Cards[first+1:], kind)
		if _, err := s.FirstOfPair(ctx, 1, first); err != nil {
			t.Fatal(err)
		}
		if _, match, err := s.SecondOfPair(ctx, 1, first, second); err != nil || !match {
			t.Fatalf("pair %d: %v %v", kind, match, err)
		}
	}
	if done, err := s.FinishPairs(ctx, 1); err != nil || done.Score() != 100 || done.Left != 2 {
		t.Fatalf("%+v %v", done, err)
	}
	if _, err := s.FinishPairs(ctx, 1); !errors.Is(err, ErrFinished) {
		t.Fatalf("finished twice: %v", err)
	}
}

func TestPairsNeedATry(t *testing.T) {
	ctx, s := context.Background(), seeded(2)
	if _, _, err := s.SecondOfPair(ctx, 1, 0, 1); !errors.Is(err, ErrMove) {
		t.Fatalf("second card without a first: %v", err)
	}
	for range pairsTries {
		if _, err := s.FirstOfPair(ctx, 1, 0); err != nil {
			t.Fatal(err)
		}
	}
	if _, err := s.FirstOfPair(ctx, 1, 0); !errors.Is(err, ErrNoPlays) {
		t.Fatalf("no tries left: %v", err)
	}
}

func TestSlideMovesOnlyBesideTheCrown(t *testing.T) {
	ctx, s := context.Background(), seeded(3)
	board, _ := s.Slide(ctx, 1)
	crown := slices.Index(board.Tiles, slideCrown)
	moved := 0
	for place := range board.Tiles {
		_, _, err := seededCopy(s).MoveTile(ctx, 1, place)
		if besides(place, crown, slideSide) != (err == nil) {
			t.Errorf("place %d, crown %d: %v", place, crown, err)
		}
		if err == nil {
			moved++
		}
	}
	if moved < 2 {
		t.Errorf("only %d moves", moved)
	}
	if (Slide{Tiles: []int{0, 1, 2, 3, 4, 5, 6, 7, 8}}).Score() != 100 {
		t.Error("solved board")
	}
}

func seededCopy(s *Service) *Service {
	kept := *s.states.(*memory)
	return NewService(&kept, s.roll)
}

func TestHorseReachesTheEndOnEveryTrack(t *testing.T) {
	for number := range tracks {
		horse := Horse{Track: number + 1, Lane: 2, Speed: 1, Eaten: []map[int]bool{{}, {}, {}}}
		for horse.Cell < horseGoal && horse.Rounds < 200 {
			kind := horseFaster
			if horse.at(horse.Lane, horse.Cell+1) == trackStone {
				kind = horseUp
				if horse.Lane == 1 || horse.at(horse.Lane-1, horse.Cell) == trackStone {
					kind = horseDown
				}
			}
			horse.command(kind)
			horse.Rounds++
		}
		if horse.Cell != horseGoal {
			t.Errorf("track %d stopped at %d lane %d", number+1, horse.Cell, horse.Lane)
		}
	}
}

func TestHorseObstacles(t *testing.T) {
	horse := Horse{Track: 1, Cell: 13, Lane: 1, Speed: 4, Eaten: []map[int]bool{{}, {}, {}}}
	steps := horse.command(horseFaster)
	if horse.Cell != 14 || !steps[0].Stone || horse.Speed != 1 {
		t.Errorf("stone: %+v %+v", horse, steps)
	}
	horse = Horse{Track: 1, Cell: 5, Lane: 1, Speed: 2, Eaten: []map[int]bool{{}, {}, {}}}
	steps = horse.command(horseFaster)
	if len(steps) != 2 || horse.Cell != 11 || steps[1].Kind != horseFlight || !horse.Eaten[0][6] {
		t.Errorf("radish: %+v %+v", horse, steps)
	}
}

func TestPipesCarryWater(t *testing.T) {
	cells := slices.Repeat([]int{1}, pipesCells)
	if len(wetCells(cells)) != 0 {
		t.Error("a closed cell under the tap lets water in")
	}
	cells[pipesFirstCell] = 7
	if got := len(wetCells(cells)); got != pipesSide {
		t.Errorf("one row is %d cells", got)
	}
	if got := len(wetCells(slices.Repeat([]int{pipeCross}, pipesCells))); got != pipesCells {
		t.Errorf("all crosses are %d cells", got)
	}
	ctx, s := context.Background(), seeded(4)
	if _, err := s.FinishPipes(ctx, 1); !errors.Is(err, ErrMove) {
		t.Fatalf("finished with empty cells: %v", err)
	}
	for cell := range pipesCells {
		_, err := s.LayPipe(ctx, 1, cell)
		if laid := err == nil; laid == (cell == pipesFirstCell) {
			t.Fatalf("cell %d: %v", cell, err)
		}
	}
	if _, err := s.SwapPipe(ctx, 1, pipesFirstCell); !errors.Is(err, ErrMove) {
		t.Fatalf("changed the pipe under the tap: %v", err)
	}
	if _, err := s.FinishPipes(ctx, 1); err != nil {
		t.Fatal(err)
	}
	if _, err := s.FinishPipes(ctx, 1); !errors.Is(err, ErrFinished) {
		t.Fatalf("finished twice: %v", err)
	}
	if pipes, err := s.Pipes(ctx, 1); err != nil || !pipes.Done {
		t.Fatalf("look back: %v", err)
	}
}

func TestCubeTurnsBackAndForth(t *testing.T) {
	ctx, s := context.Background(), seeded(5)
	start, _ := s.Cube(ctx, 1)
	for kind := range 2 {
		turned, err := s.TurnCube(ctx, 1, kind, 1, 0)
		if err != nil || turned.Middle == start.Middle {
			t.Fatalf("turn %d: %v", kind, err)
		}
		back, err := s.TurnCube(ctx, 1, kind, 1, 1)
		if err != nil || back.Middle != start.Middle || back.Left != start.Left || back.Top != start.Top {
			t.Fatalf("turn back %d: %v", kind, err)
		}
	}
	row := Cube{Left: face{{1, 2, 3}}, Middle: face{{4, 0, 1}}, Right: face{{2, 3, 4}}}
	row.turn(cubeTurnRow, 0, 0)
	if row.Left[0] != [3]int{2, 3, 4} || row.Middle[0] != [3]int{0, 1, 2} || row.Right[0] != [3]int{3, 4, 1} {
		t.Errorf("turned left: %+v", row)
	}
}

func TestStones(t *testing.T) {
	ctx, s := context.Background(), seeded(6)
	for range stonesOnScale {
		if _, err := s.AddStone(ctx, 1, 4); err != nil {
			t.Fatal(err)
		}
	}
	if _, err := s.AddStone(ctx, 1, 4); !errors.Is(err, ErrMove) {
		t.Fatalf("eleventh stone: %v", err)
	}
	for place := 1; place <= stoneShovels; place++ {
		if _, err := s.RemoveStone(ctx, 1, place); err != nil {
			t.Fatal(err)
		}
	}
	if stones, err := s.RemoveStone(ctx, 1, 5); !errors.Is(err, ErrNoPlays) || stones.Weight() != 7*4*stoneUnit {
		t.Fatalf("no shovels: %v %d", err, stones.Weight())
	}
}

func TestFarm(t *testing.T) {
	ctx, s := context.Background(), seeded(7)
	if _, err := s.PlantCarrot(ctx, 1, 0, 0); !errors.Is(err, ErrMove) {
		t.Fatalf("far cell: %v", err)
	}
	farm, _ := s.Farm(ctx, 1)
	step := s.PlantCarrot
	if farm.Map[5][0] == farmRock {
		step = s.BlastRock
	}
	if farm, err := step(ctx, 1, 5, 0); err != nil || farm.Score() != 2*farmCellMark || farm.Shown()[6][0] != farmCarrot {
		t.Fatalf("%+v %v", farm, err)
	}
	if _, err := s.PlantCarrot(ctx, 1, 6, 0); !errors.Is(err, ErrMove) {
		t.Fatalf("back onto a carrot: %v", err)
	}
}

func TestGems(t *testing.T) {
	ctx := context.Background()
	for seed := range uint64(30) {
		s := seeded(seed)
		gems, _ := s.Gems(ctx, 1)
		if lines := alchemistField.lines(gems.Board); len(lines) > 0 {
			t.Fatalf("seed %d starts with lines %v", seed, lines)
		}
		swaps := 0
		for turn := 0; turn < gemMoves; turn++ {
			if gems, steps, ok := firstSwap(ctx, s, gems); ok {
				swaps++
				last := steps[len(steps)-1]
				if len(alchemistField.lines(last.Board)) > 0 || last.Points != gems.Points || last.Removed[0] < (gemHidden-1)*gemColumns {
					t.Fatalf("seed %d: %+v", seed, last)
				}
				continue
			}
			if _, err := s.MixGems(ctx, 1); err != nil {
				t.Fatal(err)
			}
		}
		if _, err := s.FinishGems(ctx, 1); err != nil || swaps == 0 {
			t.Fatalf("seed %d: %d swaps, %v", seed, swaps, err)
		}
	}
}

func firstSwap(ctx context.Context, s *Service, _ Gems) (Gems, []GemStep, bool) {
	for cell := gemHidden * gemColumns; cell < gemRows*gemColumns; cell++ {
		for _, other := range []int{cell + 1, cell + gemColumns} {
			if gems, steps, err := s.SwapGems(ctx, 1, cell, other); err == nil {
				return gems, steps, true
			}
		}
	}
	return Gems{}, nil, false
}
