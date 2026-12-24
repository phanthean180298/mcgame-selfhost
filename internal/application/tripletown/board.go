// Open-sourced by BaoLT

// The board of "Tiêu trừ khoái lạc": six by six monsters with two rows waiting on each side. The client
// works out every elimination on its own from the same board, so the rules here copy its onTripleKill,
// including the bomb, which takes its columns from the row of the bomb. Monsters move in direction 1 down,
// 3 right, 5 up and 7 left, and the row waiting behind them fills the gaps.
package tripletown

import "maps"

const (
	Side       = 6
	Waiting    = 2
	firstID    = 900001
	specialOdd = 12
)

const (
	Plain = iota
	Bomb
	Double
	ArrowUp
	ArrowLeft
	ArrowDown
	ArrowRight
	specials = ArrowRight
)

const (
	down  = 1
	right = 3
	up    = 5
	left  = 7
	turns = 8
)

var (
	Kinds      = []int{2319, 2320, 2321, 2322, 2323, 2324}
	arrows     = map[int]int{ArrowUp: up, ArrowLeft: left, ArrowDown: down, ArrowRight: right}
	directions = []int{down, right, up, left}
)

type Monster struct {
	ID      int
	Kind    int
	Special int
	Locked  bool
}

type cell struct{ x, y int }

type Board struct {
	cells  map[cell]Monster
	wait   map[int]map[cell]Monster
	nextID int
	random func(int) int
}

func newBoard(random func(int) int) *Board {
	board := &Board{cells: map[cell]Monster{}, wait: map[int]map[cell]Monster{}, nextID: firstID, random: random}
	for x := range Side {
		for y := range Side {
			at := cell{x, y}
			board.cells[at] = board.fresh()
			for len(board.matches()) > 0 {
				monster := board.cells[at]
				monster.Kind = Kinds[random(len(Kinds))]
				board.cells[at] = monster
			}
		}
	}
	for _, direction := range directions {
		board.wait[direction] = map[cell]Monster{}
		for line := range Side {
			for depth := range Waiting {
				board.wait[direction][cell{depth, line}] = board.fresh()
			}
		}
	}
	return board
}

func (b *Board) fresh() Monster {
	monster := Monster{ID: b.nextID, Kind: Kinds[b.random(len(Kinds))]}
	b.nextID++
	if b.random(100) < specialOdd {
		monster.Special = 1 + b.random(specials)
	}
	return monster
}

func (b *Board) find(id int) (cell, bool) {
	for at, monster := range b.cells {
		if monster.ID == id {
			return at, true
		}
	}
	return cell{}, false
}

func (b *Board) same(first, second cell) bool {
	one, ok := b.cells[first]
	other, known := b.cells[second]
	return ok && known && one.Kind == other.Kind
}

func (b *Board) matches() map[cell]bool {
	found := map[cell]bool{}
	for at := range b.cells {
		for _, step := range []cell{{1, 0}, {0, 1}} {
			second, third := cell{at.x + step.x, at.y + step.y}, cell{at.x + 2*step.x, at.y + 2*step.y}
			if b.same(at, second) && b.same(at, third) {
				found[at], found[second], found[third] = true, true, true
			}
		}
	}
	return found
}

func (b *Board) eliminate() (points int) {
	matched := b.matches()
	gone := maps.Clone(matched)
	for at := range matched {
		if b.cells[at].Special != Bomb {
			continue
		}
		for i := -1; i <= 1; i++ {
			for j := -1; j <= 1; j++ {
				near := cell{at.x + i, at.x + j}
				if _, ok := b.cells[near]; ok {
					gone[near] = true
				}
			}
		}
	}
	for at := range gone {
		points++
		if matched[at] && b.cells[at].Special == Double {
			points++
		}
		delete(b.cells, at)
	}
	return points
}

func (b *Board) holes() bool { return len(b.cells) < Side*Side }

func along(direction, line, step int) cell {
	switch direction {
	case down:
		return cell{step, line}
	case up:
		return cell{Side - 1 - step, line}
	case right:
		return cell{line, step}
	default:
		return cell{line, Side - 1 - step}
	}
}

func (b *Board) fill(direction int) {
	for line := range Side {
		queue := make([]Monster, 0, Side+Waiting)
		for step := Side - 1; step >= 0; step-- {
			if monster, ok := b.cells[along(direction, line, step)]; ok {
				queue = append(queue, monster)
			}
		}
		for depth := range Waiting {
			queue = append(queue, b.wait[direction][cell{depth, line}])
		}
		for len(queue) < Side+Waiting {
			queue = append(queue, b.fresh())
		}
		for i, monster := range queue {
			if i < Side {
				b.cells[along(direction, line, Side-1-i)] = monster
				continue
			}
			b.wait[direction][cell{i - Side, line}] = monster
		}
	}
}
