// What each plan shoots. A fight ends at round 30 on the server, so each plays 29 rounds and the archer flees in the last.
// marks: every level of every skill once. random: any skill. long: only casts that go on with the chain, of all skills.
// arrows: the same with Phi Vũ alone. loops: loops of the reference folder, each after an opening that makes it fit.
// expire: a round of rest between two casts. keep and channel: what is left in the next fight, on the same and another channel.
package main

import (
	"errors"
	"math/rand/v2"
	"strings"
	"time"
)

const (
	lookAhead    = 4
	otherLine    = 2
	firstLine    = 1
	mostOpenings = 12
	mostSteps    = 200
	stride       = 60
	stepTime     = 1100 * time.Millisecond
	linePause    = 4 * time.Second
	loopLetters  = "0123456789A"
)

var plays = map[string]func(*duel) error{
	"marks": marks, "random": random, "long": long, "arrows": arrows, "loops": loops, "expire": expire, "keep": keep, "channel": channel, "wild": wild,
}

func (d *duel) inFight(play func() error) error {
	if err := d.begin(); err != nil {
		return err
	}
	err := play()
	if errors.Is(err, errOver) {
		err = nil
	}
	return errors.Join(err, d.finish())
}

func wild(d *duel) error {
	d.wild = true
	defer func() { d.wild = false }()
	d.fighters, d.round, d.over = map[int]map[string]any{}, 1, false
	d.archer.forget()
	for i := range mostSteps {
		if err := d.archer.conn.Call("cbom", 5+d.archer.sent.Add(1), float64(duelX+stride*(i%2)), float64(duelY)); err != nil {
			return err
		}
		time.Sleep(stepTime)
		if len(d.archer.events) > 0 && d.opened() == nil {
			for !d.over {
				s := d.next(shots)
				if s.ID == 0 {
					break
				}
				if err := d.shoot(s); err != nil {
					return errors.Join(err, d.finish())
				}
			}
			return d.finish()
		}
	}
	return errors.New("no monsters met")
}

func marks(d *duel) error {
	order := rand.Perm(len(shots))
	for len(order) > 0 {
		part := order[:min(rounds, len(order))]
		order = order[len(part):]
		err := d.inFight(func() error {
			for _, i := range part {
				if err := d.shoot(shots[i]); err != nil {
					return err
				}
			}
			return nil
		})
		if err != nil {
			return err
		}
	}
	return nil
}

func random(d *duel) error {
	return d.inFight(func() error {
		for range rounds {
			s := shots[rand.IntN(len(shots))]
			if s.Cost > d.mana() {
				continue
			}
			if err := d.shoot(s); err != nil {
				return err
			}
		}
		return nil
	})
}

func (d *duel) reach(c chain, s shot, mana, life, round, depth int, pool []shot) int {
	c.cast(s, mana-s.Cost, life, round)
	if c.Waits == 0 {
		return 0
	}
	if depth == 0 {
		return 1
	}
	best := 0
	for _, i := range rand.Perm(len(pool)) {
		if n := pool[i]; n.Element == c.Waits {
			if best = max(best, 1+d.reach(c, n, mana-s.Cost, life, round+1, depth-1, pool)); best > depth {
				break
			}
		}
	}
	return best
}

func (d *duel) next(pool []shot) shot {
	best, chosen := -1, shot{}
	for _, i := range rand.Perm(len(pool)) {
		s := pool[i]
		if s.Cost > d.mana() {
			continue
		}
		worth := d.reach(*d.rule, s, d.mana(), d.life(), d.round, lookAhead, pool)
		if d.rule.matches(s, d.round) {
			worth += 100
		}
		if worth > best {
			best, chosen = worth, s
		}
	}
	return chosen
}

func (d *duel) goOn(pool []shot) error {
	return d.inFight(func() error {
		for range rounds {
			s := d.next(pool)
			if s.ID == 0 {
				return nil
			}
			if err := d.shoot(s); err != nil {
				return err
			}
		}
		return nil
	})
}

func long(d *duel) error   { return d.goOn(shots) }
func arrows(d *duel) error { return d.goOn(shots[:10]) }

func (d *duel) fits(loop string) bool {
	c, mana := *d.rule, d.mana()
	for i := range rounds + 1 - d.round {
		s := arrow(strings.IndexByte(loopLetters, loop[i%len(loop)]))
		if i > 0 && !c.matches(s, d.round+i) {
			return false
		}
		mana -= s.Cost
		c.cast(s, mana, d.life(), d.round+i)
	}
	return true
}

func (d *duel) fitting() string {
	var found []string
	for _, loop := range referenceLoops {
		if !d.played[loop] && d.fits(loop) {
			found = append(found, loop)
		}
	}
	if len(found) == 0 {
		return ""
	}
	return found[rand.IntN(len(found))]
}

func loops(d *duel) error {
	name := d.name
	return d.inFight(func() error {
		for range mostOpenings {
			loop := d.fitting()
			if loop == "" {
				d.name = name + "-opening"
				if err := d.shoot(arrow(1 + rand.IntN(10))); err != nil {
					return err
				}
				continue
			}
			d.played[loop] = true
			d.name = name + "[" + loop + "]"
			for i := 0; d.round <= rounds; i++ {
				if err := d.shoot(arrow(strings.IndexByte(loopLetters, loop[i%len(loop)]))); err != nil {
					return err
				}
			}
			return nil
		}
		return nil
	})
}

func expire(d *duel) error {
	return d.inFight(func() error {
		for d.round+2 <= rounds {
			if err := d.shoot(d.leading(true)); err != nil {
				return err
			}
			waits := d.rule.Waits
			if err := d.wait(); err != nil {
				return err
			}
			if err := d.shoot(d.of(waits)); err != nil {
				return err
			}
		}
		return nil
	})
}

func (d *duel) leading(lit bool) shot {
	for _, i := range rand.Perm(len(shots)) {
		if s := shots[i]; ((d.mana()-s.Cost)%3 == s.Mark) == lit {
			return s
		}
	}
	return shots[0]
}

func (d *duel) of(element int) shot {
	for _, i := range rand.Perm(len(shots)) {
		if shots[i].Element == element {
			return shots[i]
		}
	}
	return shots[0]
}

func (d *duel) openAndFlee() error {
	return d.inFight(func() error { return d.shoot(d.leading(true)) })
}

func (d *duel) hiddenOf(mark int) shot {
	for _, i := range rand.Perm(len(shots)) {
		if s := shots[i]; s.Mark == mark && (d.mana()-s.Cost)%3 != s.Mark {
			return s
		}
	}
	return shots[0]
}

func (d *duel) afterwards() error {
	mark := d.rule.Mark
	if !d.rule.Kept {
		mark = d.lastMark
	}
	return d.inFight(func() error {
		first := d.hiddenOf(mark)
		if err := d.shoot(first); err != nil {
			return err
		}
		element := d.rule.Waits
		if element == 0 {
			element = next(first.Element, d.lastLife)
		}
		return d.shoot(d.of(element))
	})
}

func keep(d *duel) error {
	name := d.name
	if err := d.openAndFlee(); err != nil {
		return err
	}
	d.name = name + "-after"
	return d.afterwards()
}

func channel(d *duel) error {
	name := d.name
	if err := d.openAndFlee(); err != nil {
		return err
	}
	d.lastMark, d.lastLife = d.rule.Mark, d.rule.Life
	for _, to := range []int{otherLine, firstLine} {
		if err := d.archer.conn.Call("changeLine", 5+d.archer.sent.Add(1), float64(to)); err != nil {
			return err
		}
		time.Sleep(linePause)
	}
	d.rule.lost()
	d.name = name + "-after"
	return d.afterwards()
}
