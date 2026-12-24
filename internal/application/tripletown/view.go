// Open-sourced by BaoLT

// The board in the shape the client reads it: instDict by monster id, topDict and bottomDict by waiting
// row and column, leftDict and rightDict by row and waiting column.
package tripletown

import (
	"cmp"
	"maps"
	"slices"
	"strconv"
)

type Row struct {
	Leader  Player
	Members []int64
	Score   int
}

func monsterData(monster Monster, at cell, waiting bool) map[string]interface{} {
	return map[string]interface{}{
		"instId": monster.ID, "npcId": monster.Kind, "index": strconv.Itoa(monster.ID - firstID + 1),
		"specType": monster.Special, "xpos": at.x, "ypos": at.y, "isStandBy": waiting, "isLockUp": monster.Locked,
	}
}

func (b *Board) data() map[string]interface{} {
	board := map[string]interface{}{}
	for at, monster := range b.cells {
		board[strconv.Itoa(monster.ID)] = monsterData(monster, at, false)
	}
	return map[string]interface{}{
		"instDict": board, "topDict": b.waiting(down), "bottomDict": b.waiting(up),
		"leftDict": b.waiting(right), "rightDict": b.waiting(left),
	}
}

func (b *Board) waiting(direction int) map[string]interface{} {
	rows := map[string]interface{}{}
	for at, monster := range b.wait[direction] {
		outer, inner := at.x, at.y
		if direction == right || direction == left {
			outer, inner = at.y, at.x
		}
		row, ok := rows[strconv.Itoa(outer)].(map[string]interface{})
		if !ok {
			row = map[string]interface{}{}
			rows[strconv.Itoa(outer)] = row
		}
		row[strconv.Itoa(inner)] = monsterData(monster, at, true)
	}
	return rows
}

func (p *plaza) turnData() map[string]interface{} {
	return map[string]interface{}{
		"npcDir": p.direction, "turnTime": p.turnTime, "turnType": p.turnType,
		"turnAfter": p.turnAfter, "turnChance": p.chances,
	}
}

func (e *Event) View(playerID int64) (map[string]interface{}, bool) {
	e.mu.Lock()
	defer e.mu.Unlock()
	home := e.plazaOf(playerID)
	if home == nil {
		return nil, false
	}
	state := home.board.data()
	maps.Copy(state, home.turnData())
	state["leaderId"] = strconv.FormatInt(home.leader.ID, 10)
	return map[string]interface{}{
		"plaza": state, "config": map[string]interface{}{"npcLen": Side, "standLen": Waiting},
	}, true
}

func (e *Event) LeaderOf(playerID int64) (int64, bool) {
	e.mu.Lock()
	defer e.mu.Unlock()
	if home := e.plazaOf(playerID); home != nil {
		return home.leader.ID, true
	}
	return 0, false
}

func (e *Event) Rank() []Row {
	e.mu.Lock()
	defer e.mu.Unlock()
	return e.rank()
}

func (e *Event) rank() []Row {
	rows := make([]Row, 0, len(e.plazas))
	for _, one := range e.plazas {
		rows = append(rows, Row{Leader: one.leader, Members: one.ids(), Score: one.score})
	}
	slices.SortStableFunc(rows, func(a, b Row) int { return cmp.Compare(b.Score, a.Score) })
	return rows
}
