// Open-sourced by BaoLT

// What the client is shown. It keeps soldiers by the key of the map, so the key is the id of the unit;
// towers and bases are nested one level deeper. A negative speed is what the client expects: it subtracts
// the way of side 1 and adds the way of side 2.
package tula

import (
	"strconv"
	"time"
)

const (
	stateWaiting = 0
	statePlaying = 1
	stateOver    = 2
	rankTab      = "3"
)

var laneNames = [3]string{"", "A", "B"}

func millis(at time.Time) float64 { return float64(at.UnixMilli()) }

func unitData(unit *Unit) map[string]interface{} {
	data := map[string]interface{}{
		"index": unit.ID, "npcId": unit.Kind, "group": unit.Side, "lineId": unit.Lane + 1, "pIndex": unit.Place,
		"hp": unit.HP, "maxhp": unit.Max, "isDead": unit.Dead, "inBattle": unit.Fought, "inAttack": unit.Attacks,
	}
	if unit.Role == Soldier {
		data["speed"] = -walkSpeed
		data["moveTime"] = float64(unit.walked.Milliseconds())
		data["startMoveTime"] = millis(unit.since)
		data["nx"], data["ny"] = unit.X, unit.Y
	}
	return data
}

func unitList(units []*Unit) []interface{} {
	list := make([]interface{}, len(units))
	for i, unit := range units {
		list[i] = unitData(unit)
	}
	return list
}

func soldiersBySide(units []*Unit, side int, wanted func(*Unit) bool) map[string]interface{} {
	group := map[string]interface{}{}
	for _, unit := range units {
		if unit.Side == side && wanted(unit) {
			group[strconv.Itoa(unit.ID)] = unitData(unit)
		}
	}
	return group
}

func buildingsBySide(units []*Unit, side int, wanted func(*Unit) bool) map[string]interface{} {
	group := map[string]interface{}{}
	for _, unit := range units {
		if unit.Side != side || !wanted(unit) {
			continue
		}
		lane := strconv.Itoa(unit.Lane + 1)
		if group[lane] == nil {
			group[lane] = map[string]interface{}{}
		}
		group[lane].(map[string]interface{})[strconv.Itoa(unit.Place)] = unitData(unit)
	}
	return group
}

func (f *Field) data(wanted func(*Unit) bool) map[string]interface{} {
	data := map[string]interface{}{"HPA": f.hp[Alliance], "HPB": f.hp[Demons]}
	for _, side := range []int{Alliance, Demons} {
		name := laneNames[side]
		data["npcs"+name] = soldiersBySide(f.soldiers, side, wanted)
		data["towers"+name] = buildingsBySide(f.towers, side, wanted)
		data["centers"+name] = buildingsBySide(f.centers, side, wanted)
	}
	return data
}

func (e *Event) changes() map[string]interface{} {
	count := 0
	data := e.field.data(func(unit *Unit) bool {
		if unit.changed {
			count++
		}
		return unit.changed
	})
	for _, group := range [][]*Unit{e.field.soldiers, e.field.towers, e.field.centers} {
		for _, unit := range group {
			unit.changed = false
		}
	}
	if count == 0 {
		return nil
	}
	return data
}

func (e *Event) View(id int64) (map[string]interface{}, bool) {
	e.mu.Lock()
	defer e.mu.Unlock()
	player := e.find(id)
	if player == nil || e.day != dayOf(e.now()) {
		return nil, false
	}
	now := e.now()
	data := map[string]interface{}{"HPA": float64(CenterHP), "HPB": float64(CenterHP), "state": stateWaiting}
	if e.field != nil {
		player.shown = true
		data = e.field.data(func(unit *Unit) bool { return !unit.Dead })
		data["state"] = statePlaying
		if !e.playing() {
			data["state"] = stateOver
		}
	}
	for _, side := range []int{Alliance, Demons} {
		lands := map[string]interface{}{}
		for place := range 2 {
			lands[strconv.Itoa(place+1)] = map[string]interface{}{"0": map[string]interface{}{
				"index": firstUnitID - 2*side - place, "npcId": healKinds[side], "lineId": place + 1, "pIndex": 0, "group": side, "isDead": false,
			}}
		}
		data["recover"+laneNames[side]] = lands
	}
	data["totalScoreA"], data["totalScoreB"] = e.total(Alliance), e.total(Demons)
	return map[string]interface{}{"tData": data, "nt": millis(now), "grouping": false}, true
}

func (e *Event) total(side int) int {
	total := e.bonus[side]
	for _, player := range e.players {
		if player.side == side {
			total += player.score
		}
	}
	return total
}

func (e *Event) Panel(id int64) map[string]interface{} {
	e.mu.Lock()
	defer e.mu.Unlock()
	battle := map[string]interface{}{"scoreA": e.total(Alliance), "scoreB": e.total(Demons), "HPA": float64(CenterHP), "HPB": float64(CenterHP)}
	towers, levels, state := map[string]interface{}{}, map[string]interface{}{"lvlA": 0, "lvlB": 0}, stateWaiting
	if e.field != nil {
		state = statePlaying
		if e.winner != 0 {
			state = stateOver
		}
		battle["HPA"], battle["HPB"] = e.field.hp[Alliance], e.field.hp[Demons]
		levels["lvlA"], levels["lvlB"] = e.field.level(Alliance), e.field.level(Demons)
		for _, tower := range e.field.towers {
			towers[laneNames[tower.Side]+strconv.Itoa(tower.Lane+1)+strconv.Itoa(tower.Place)] = map[string]interface{}{"now": tower.HP, "max": tower.Max}
		}
	}
	rows := []interface{}{}
	for i, standing := range e.standings() {
		rows = append(rows, map[string]interface{}{
			"rank": i, "name": standing.Name, "group": sideNames[standing.Side], "score": standing.Score, "pvp": standing.PVP,
		})
	}
	score := 0
	if player := e.find(id); player != nil {
		score = player.score
	}
	return map[string]interface{}{
		"battle": battle, "rank": map[string]interface{}{rankTab: rows}, "state": state, "score": score,
		"tower": towers, "npc": levels,
	}
}

var sideNames = [3]string{"", "Liên quân", "Ác Ma"}
