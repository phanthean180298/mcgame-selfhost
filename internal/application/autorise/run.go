// Raising one feature again and again within a sum of gold the player typed in.
// The sum is a ceiling: a try starts only when its whole price still fits, and the price is read anew before every try.
// Odds, prices and what a lost try costs are those of a single press, because every try is that same call.
// What was spent is the larger of the price that was read and the gold that really left the purse. A try that takes more
// than its price ends the run. A run also ends at the level the player chose, at the highest level, when the purse is
// too small, and when a try changes nothing.
package autorise

import (
	"errors"

	domainrise "mcgame-server/internal/domain/autorise"
)

type Reason string

const (
	Going   Reason = ""
	Target  Reason = "target"
	Highest Reason = "max"
	Spent   Reason = "budget"
	NoGold  Reason = "gold"
	Blocked Reason = "blocked"
	Stopped Reason = "stopped"

	MostGold = 1_000_000_000_000
)

var (
	ErrBadBudget = errors.New("autorise: the sum of gold is not a whole number above zero")
	ErrRefused   = errors.New("autorise: the try changed nothing")
	ErrOverpaid  = errors.New("autorise: the try took more than its price")
)

type Step struct {
	domainrise.View
	Call string
	Args []interface{}
}

type Feature interface {
	Look(left int64) (Step, error)
	Try(step Step) error
	Gold() (int64, error)
}

type Run struct {
	Budget int64
	Stop   int
	Start  int
	Level  int
	Spent  int64
	Tries  int
	Reason Reason
	Err    error
}

func New(budget int64, stop int, first Step) (*Run, error) {
	if budget < 1 || budget > MostGold {
		return nil, ErrBadBudget
	}
	return &Run{Budget: budget, Stop: stop, Start: first.Level, Level: first.Level}, nil
}

func (r *Run) Left() int64 {
	return max(r.Budget-r.Spent, 0)
}

func (r *Run) end(reason Reason, err error) {
	r.Reason, r.Err = reason, err
}

func (r *Run) Advance(feature Feature, pause func(tries int) bool) {
	step, err := feature.Look(r.Left())
	for tries := 0; r.Reason == Going; tries++ {
		if step.Most > 0 {
			r.Level = step.Level
		}
		if err != nil {
			r.end(Blocked, err)
			return
		}
		if reason := r.whyEnd(step); reason != Going {
			r.end(reason, nil)
			return
		}
		if pause(tries) {
			return
		}
		step, err = r.try(feature, step)
	}
}

func (r *Run) whyEnd(step Step) Reason {
	switch {
	case step.Done():
		return Highest
	case r.Stop > 0 && step.Level >= r.Stop:
		return Target
	case step.Price > r.Left():
		return Spent
	case step.Price > step.Purse:
		return NoGold
	}
	return Going
}

func (r *Run) try(feature Feature, step Step) (Step, error) {
	before, err := feature.Gold()
	if err != nil {
		return step, err
	}
	failed := feature.Try(step)
	paid := step.Price
	if after, err := feature.Gold(); err == nil {
		paid = before - after
	}
	next, err := feature.Look(r.Left())
	if failed != nil || (err == nil && next.Mark == step.Mark) {
		r.Spent += max(paid, 0)
		return next, errors.Join(ErrRefused, failed)
	}
	r.Tries++
	r.Spent += max(paid, step.Price)
	if paid > step.Price {
		return next, ErrOverpaid
	}
	if err != nil {
		return next, err
	}
	return feature.Look(r.Left())
}
