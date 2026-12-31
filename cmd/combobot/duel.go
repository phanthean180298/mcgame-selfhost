// Plays one round of a fight and reads out of its actions what the cast of the archer did.
package main

import (
	"encoding/json"
	"errors"
	"fmt"
	"strconv"
	"time"
)

const (
	actAttack    = -10.0
	actDefend    = -20.0
	actEscape    = -30.0
	actSkill     = -50.0
	readTime     = 300 * time.Millisecond
	rounds       = 29
	firstOwnSeat = 10
	healBelow    = 4
	startIn      = time.Second
	chainState   = 1125
)

var errOver = errors.New("the fight is over")

type castRecord struct {
	Fight, Skill                   string
	Round, Level, ID               int
	ManaBefore, ManaLeft, Life     int
	Matched                        bool
	Lit                            bool
	Waits, WantSign, Sign, State   int
	Damage, Share, Blows, TargetHP int
	Critical, Missed               bool
	Targets                        int
	Fault                          string
}

type duel struct {
	name           string
	archer, healer *line
	heal           int
	archerID       int
	healerID       int
	wild           bool
	out            *json.Encoder
	rule           *chain
	seat, target   int
	fighters       map[int]map[string]any
	round          int
	over           bool
	records        []castRecord
	played         map[string]bool
	lastMark       int
	lastLife       int
}

func order(action float64, target, skill int) map[string]any {
	return map[string]any{"action": action, "tid": strconv.Itoa(target), "id": float64(skill), "level": 1.0}
}

func (d *duel) take(fighters map[string]any) {
	for key, value := range fighters {
		if seat, err := strconv.Atoi(key); err == nil {
			d.fighters[seat] = object(value)
		}
	}
}

func (d *duel) begin() error {
	d.fighters, d.round, d.over = map[int]map[string]any{}, 1, false
	d.archer.forget()
	d.healer.forget()
	got, err := d.archer.ask("PVPStartClient", float64(d.healerID))
	if err != nil {
		return err
	}
	if got["success"] != true {
		return fmt.Errorf("the duel was refused: %v", got)
	}
	return d.opened()
}

func (d *duel) opened() error {
	args, err := d.archer.await("onBattleStart", startIn)
	if err != nil {
		return err
	}
	d.take(object(object(args[len(args)-1])["cList"]))
	d.target = -1
	for seat, f := range d.fighters {
		switch number(f["id"]) {
		case d.archerID:
			d.seat = seat
		case d.healerID:
			d.target = seat
		default:
			if d.wild && seat < firstOwnSeat {
				d.target = seat
			}
		}
	}
	if d.target < 0 {
		return fmt.Errorf("places not found in %v", d.fighters)
	}
	time.Sleep(readTime)
	return nil
}

func (d *duel) mana() int { return number(d.fighters[d.seat]["mp"]) }
func (d *duel) life() int { return number(d.fighters[d.seat]["hp"]) }

func (d *duel) play(mine map[string]any) (map[string]any, error) {
	if !d.wild {
		orders := []any{order(actDefend, d.target, 0), order(actDefend, d.target, 0)}
		if f := d.fighters[d.target]; d.heal > 0 && healBelow*number(f["hp"]) < number(f["hpMax"])*(healBelow-1) {
			orders[0] = order(actSkill, d.target, d.heal)
		}
		if _, err := d.healer.ask("battleUpdateCmd", orders); err != nil {
			return nil, err
		}
	}
	got, err := d.archer.ask("battleUpdateCmd", []any{mine, order(actDefend, d.seat, 0)})
	if err != nil {
		return nil, err
	}
	if got["cList"] == nil {
		return nil, fmt.Errorf("the round was not played: %v", got)
	}
	d.over = got["battleEnded"] == true
	d.round = number(got["round"]) + 1
	time.Sleep(readTime)
	return got, nil
}

func (d *duel) wait() error {
	got, err := d.play(order(actDefend, d.seat, 0))
	if err == nil {
		d.take(object(got["cList"]))
	}
	return err
}

func (d *duel) shoot(s shot) error {
	if d.over {
		return errOver
	}
	round, before, life := d.round, d.mana(), d.life()
	goal := d.target
	if hp := number(d.fighters[goal]["hp"]); hp <= 0 {
		for seat, f := range d.fighters {
			if number(f["hp"]) > 0 && seat < firstOwnSeat {
				goal = seat
			}
		}
	}
	got, err := d.play(order(actSkill, goal, s.ID))
	if err != nil {
		return err
	}
	r := castRecord{Fight: d.name, Skill: s.Name, Level: s.Level, ID: s.ID, Round: round, ManaBefore: before, ManaLeft: before - s.Cost, Share: s.Share}
	d.read(&r, got, s, life, goal)
	d.take(object(got["cList"]))
	r.TargetHP = number(d.fighters[goal]["hp"])
	d.records = append(d.records, r)
	return d.out.Encode(r)
}

func (d *duel) read(r *castRecord, got map[string]any, s shot, life, goal int) {
	r.Life = life
	hp := number(d.fighters[goal]["hp"])
	casting := false
	targets := map[int]bool{}
	for _, raw := range list(got["actions"]) {
		action := object(raw)
		from, to := number(action["sid"]), number(action["tid"])
		source, state := object(action["sSObj"]), object(action["tSObj"])
		name, _ := source["skill"].(string)
		now, isHurt := state["hHp"]
		if from == d.seat && name != "" {
			casting = true
			if left, ok := source["uMp"]; ok && r.Blows == 0 {
				r.ManaLeft = number(left)
			}
			if isHurt && to != d.seat {
				targets[to] = true
			}
			if to == goal {
				r.Blows++
				if r.Blows == 1 {
					r.Critical = state["cri"] == true
					r.Missed = !isHurt
					if isHurt {
						r.Damage = hp - number(now)
					}
				}
			}
		}
		if to == goal {
			for _, key := range []string{"hHp", "rHp"} {
				if value, ok := state[key]; ok {
					hp = number(value)
				}
			}
		}
		if to == d.seat && !casting {
			for _, key := range []string{"hHp", "rHp"} {
				if value, ok := state[key]; ok {
					r.Life = number(value)
				}
			}
		}
		if to == d.seat && casting {
			r.Sign, r.State = signIn(state["buffAdd"], r.Sign, r.State)
		}
	}
	r.Targets = len(targets)
	if !casting {
		r.Fault = "the skill was not cast"
		return
	}
	r.Matched = d.rule.matches(s, r.Round)
	d.rule.cast(s, r.ManaLeft, r.Life, r.Round)
	r.Lit, r.Waits, r.WantSign = d.rule.Lit, d.rule.Waits, d.rule.sign()
	switch {
	case r.Sign != r.WantSign:
		r.Fault = fmt.Sprintf("sign %s, want %s", elementName[r.Sign], elementName[r.WantSign])
	case (r.State > 0) != (r.WantSign > 0):
		r.Fault = "the state Chuỗi Nguyên Tố does not follow the sign"
	case r.ManaLeft != r.ManaBefore-s.Cost:
		r.Fault = fmt.Sprintf("paid %d, want %d", r.ManaBefore-r.ManaLeft, s.Cost)
	}
}

func signIn(added any, sign, chained int) (int, int) {
	id := number(object(added)["id"])
	if element, known := signOf[id]; known {
		return element, chained
	}
	if id == chainState {
		return sign, 1
	}
	return sign, chained
}

func (d *duel) finish() error {
	if !d.over {
		if _, err := d.play(order(actEscape, d.seat, 0)); err != nil {
			return err
		}
	}
	for _, l := range []*line{d.archer, d.healer} {
		if d.wild && l == d.healer {
			continue
		}
		if _, err := l.ask("battlePlayEnd"); err != nil {
			return err
		}
	}
	d.rule.fightOver()
	time.Sleep(2 * time.Second)
	return nil
}
