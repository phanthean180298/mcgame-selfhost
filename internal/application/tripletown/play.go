// Open-sourced by BaoLT

// What a player does on the board between two eliminations: swap, fight, change the turn.
package tripletown

type Change struct {
	Members   []int64
	Direction int
	First     map[string]interface{}
	Second    map[string]interface{}
	Turn      map[string]interface{}
}

func (e *Event) Swap(playerID int64, first, second int) (Change, error) {
	e.mu.Lock()
	defer e.mu.Unlock()
	home, err := e.playing(playerID)
	if err != nil {
		return Change{}, err
	}
	from, ok := home.board.find(first)
	to, known := home.board.find(second)
	if !ok || !known {
		return Change{}, ErrGone
	}
	one, other := home.board.cells[from], home.board.cells[to]
	if one.Locked || other.Locked {
		return Change{}, ErrBusy
	}
	if gap := (from.x-to.x)*(from.x-to.x) + (from.y-to.y)*(from.y-to.y); gap != 1 {
		return Change{}, ErrNotNear
	}
	if home.swaps[playerID] <= 0 {
		return Change{}, ErrNoSwaps
	}
	home.swaps[playerID]--
	home.board.cells[from], home.board.cells[to] = other, one
	return Change{Members: home.ids(), First: monsterData(one, to, false), Second: monsterData(other, from, false)}, nil
}

func (e *Event) Challenge(playerID int64, id int) (kind int, err error) {
	e.mu.Lock()
	defer e.mu.Unlock()
	home, err := e.playing(playerID)
	if err != nil {
		return 0, err
	}
	at, ok := home.board.find(id)
	if !ok {
		return 0, ErrGone
	}
	monster := home.board.cells[at]
	if monster.Locked {
		return 0, ErrBusy
	}
	monster.Locked = true
	home.board.cells[at] = monster
	return monster.Kind, nil
}

func (e *Event) Fought(playerID int64, id int, won bool) (Change, bool) {
	e.mu.Lock()
	defer e.mu.Unlock()
	home := e.plazaOf(playerID)
	if home == nil {
		return Change{}, false
	}
	at, ok := home.board.find(id)
	if !ok {
		return Change{}, false
	}
	monster := home.board.cells[at]
	monster.Locked = false
	home.board.cells[at] = monster
	if !won || PhaseAt(e.now()) != Playing {
		return Change{}, false
	}
	delete(home.board.cells, at)
	home.score++
	if direction, arrow := arrows[monster.Special]; arrow {
		home.direction = direction
	}
	return Change{Members: home.ids(), Direction: home.direction}, true
}

func (e *Event) ChangeTurn(playerID int64, kind int) (Change, error) {
	e.mu.Lock()
	defer e.mu.Unlock()
	home, err := e.playing(playerID)
	if err != nil {
		return Change{}, err
	}
	if home.chances <= 0 {
		return Change{}, ErrNoTurns
	}
	switch {
	case kind == reduceTurn && home.turnAfter > hastenMinimum:
		home.turnAfter--
	case turnSteps[kind] != 0:
		home.turnType = kind
	default:
		return Change{}, ErrTurn
	}
	home.chances--
	return Change{Members: home.ids(), Turn: home.turnData()}, nil
}

func (e *Event) Turn(playerID int64) (map[string]interface{}, bool) {
	e.mu.Lock()
	defer e.mu.Unlock()
	home := e.plazaOf(playerID)
	if home == nil {
		return nil, false
	}
	return home.turnData(), true
}
