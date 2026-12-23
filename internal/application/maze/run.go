// Open-sourced by BaoLT

// Rules of the "Mê Trận": a board of 6 columns and 9 rows, from the first cell to the last. Every step
// costs one action point and opens the event of the new cell, which must be confirmed or skipped before
// the next step. Weights, names and texts come from the client; the numbers marked as guesses in
// docs/memory/h5-night-features.md do not. The discount shop and the treasure cards are not drawn,
// because their contents are unknown. Functions return a new Run and never change the one they get.
package maze

import (
	"errors"
	"maps"
)

const (
	Columns      = 6
	Rows         = 9
	LastCell     = Columns*Rows - 1
	MinLevel     = 120
	MaxChest     = 5
	StartActions = 25
	StartSkips   = 3
	StartHeals   = 3
	QuizLength   = 5
)

type Event int

const (
	EventNone Event = iota
	EventJump
	EventStartOrEnd
	EventLoseActions
	EventGainActions
	EventHeal
	EventTrap
	EventBlessing
	EventShop
	EventChest
	EventQuiz
	EventMonsters
	EventElite
	EventAmbush
	EventBoss
)

var weights = []struct {
	event  Event
	weight int
}{
	{EventJump, 50}, {EventStartOrEnd, 50}, {EventLoseActions, 50}, {EventGainActions, 50},
	{EventHeal, 40}, {EventTrap, 20}, {EventBlessing, 40}, {EventQuiz, 50},
	{EventMonsters, 160}, {EventElite, 200}, {EventAmbush, 100}, {EventBoss, 40},
}

var (
	ErrNotRunning = errors.New("not in the maze")
	ErrPending    = errors.New("the event of this cell is still open")
	ErrTooFar     = errors.New("cell is not next to the player")
	ErrNoEvent    = errors.New("no event to answer")
	ErrNoSkips    = errors.New("no skips left")
	ErrCannotSkip = errors.New("this event cannot be skipped")
	ErrNoHeals    = errors.New("no heals left")
)

type Run struct {
	Chest    int          `json:"chest"`
	Cell     int          `json:"cell"`
	Actions  int          `json:"actions"`
	Skips    int          `json:"skips"`
	Heals    int          `json:"heals"`
	Visited  map[int]bool `json:"visited"`
	Pending  Event        `json:"pending"`
	Finished bool         `json:"finished"`
	Failed   bool         `json:"failed"`
}

type Roll func(n int) int

func Start(chest int) Run {
	return Run{Chest: chest, Actions: StartActions, Skips: StartSkips, Heals: StartHeals, Visited: map[int]bool{0: true}}
}

func (e Event) IsBattle() bool { return e >= EventMonsters && e <= EventBoss }

func (e Event) CanSkip() bool {
	return e != EventNone && e != EventGainActions && e != EventHeal && e != EventBlessing && e != EventShop && e != EventChest
}

func Neighbours(cell int) []int {
	cells := make([]int, 0, 4)
	if cell >= Columns {
		cells = append(cells, cell-Columns)
	}
	if cell%Columns > 0 {
		cells = append(cells, cell-1)
	}
	if cell%Columns < Columns-1 {
		cells = append(cells, cell+1)
	}
	if cell+Columns <= LastCell {
		cells = append(cells, cell+Columns)
	}
	return cells
}

func within(from, distance int) []int {
	cells := make([]int, 0, 12)
	for cell := 0; cell <= LastCell; cell++ {
		steps := abs(cell%Columns-from%Columns) + abs(cell/Columns-from/Columns)
		if steps > 0 && steps <= distance {
			cells = append(cells, cell)
		}
	}
	return cells
}

func abs(n int) int { return max(n, -n) }

func (r Run) active() error {
	if r.Visited == nil || r.Finished || r.Failed {
		return ErrNotRunning
	}
	return nil
}

func (r Run) moveTo(cell int) Run {
	r.Visited = maps.Clone(r.Visited)
	r.Visited[cell] = true
	r.Cell = cell
	return r.settle()
}

func (r Run) settle() Run {
	if r.Cell == LastCell && r.Pending == EventNone {
		r.Finished = true
	} else if r.Actions <= 0 && r.Pending == EventNone {
		r.Failed = true
	}
	return r
}

func (r Run) Step(cell int, roll Roll) (Run, error) {
	if err := r.active(); err != nil {
		return r, err
	}
	if r.Pending != EventNone {
		return r, ErrPending
	}
	near := false
	for _, next := range Neighbours(r.Cell) {
		near = near || next == cell
	}
	if !near {
		return r, ErrTooFar
	}
	r.Actions--
	if cell != LastCell && !r.Visited[cell] {
		r.Pending = draw(roll)
	}
	return r.moveTo(cell), nil
}

func draw(roll Roll) Event {
	total := 0
	for _, entry := range weights {
		total += entry.weight
	}
	pick := roll(total)
	for _, entry := range weights {
		if pick < entry.weight {
			return entry.event
		}
		pick -= entry.weight
	}
	return EventMonsters
}

func (r Run) Confirm(roll Roll) (Run, Event, error) {
	if err := r.active(); err != nil {
		return r, EventNone, err
	}
	event := r.Pending
	if event == EventNone {
		return r, EventNone, ErrNoEvent
	}
	if event.IsBattle() || event == EventQuiz {
		return r, event, nil
	}
	r.Pending = EventNone
	switch event {
	case EventJump:
		cells := within(r.Cell, 2)
		return r.moveTo(cells[roll(len(cells))]), event, nil
	case EventStartOrEnd:
		return r.moveTo(roll(2) * LastCell), event, nil
	case EventLoseActions:
		r.Actions = max(0, r.Actions-1-roll(3))
	case EventGainActions:
		r.Actions += 1 + roll(3)
	}
	return r.settle(), event, nil
}

func (r Run) Resolve() (Run, error) {
	if err := r.active(); err != nil {
		return r, err
	}
	if r.Pending == EventNone {
		return r, ErrNoEvent
	}
	r.Pending = EventNone
	return r.settle(), nil
}

func (r Run) Skip() (Run, error) {
	if err := r.active(); err != nil {
		return r, err
	}
	if r.Pending == EventNone {
		return r, ErrNoEvent
	}
	if !r.Pending.CanSkip() {
		return r, ErrCannotSkip
	}
	if r.Skips <= 0 {
		return r, ErrNoSkips
	}
	r.Skips--
	return r.Resolve()
}

func (r Run) Heal() (Run, error) {
	if err := r.active(); err != nil {
		return r, err
	}
	if r.Heals <= 0 {
		return r, ErrNoHeals
	}
	r.Heals--
	return r, nil
}
