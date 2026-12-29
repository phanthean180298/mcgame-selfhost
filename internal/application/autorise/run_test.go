package autorise

import (
	"errors"
	"fmt"
	"testing"

	domainrise "mcgame-server/internal/domain/autorise"
)

type fake struct {
	level, most, exp    int
	price, extra, purse int64
	perLevel            int
	refuses             bool
	lookErr             error
}

func (f *fake) Look(int64) (Step, error) {
	return Step{View: domainrise.View{Level: f.level, Most: f.most, Price: f.price, Purse: f.purse, Mark: fmt.Sprint(f.level, f.exp)}}, f.lookErr
}

func (f *fake) Try(Step) error {
	if f.refuses {
		return nil
	}
	f.purse -= f.price + f.extra
	f.exp++
	if f.exp == f.perLevel {
		f.level, f.exp = f.level+1, 0
	}
	return nil
}

func (f *fake) Gold() (int64, error) { return f.purse, nil }

func never(int) bool { return false }

func TestRunEnds(t *testing.T) {
	blocked := errors.New("level too low")
	cases := []struct {
		name   string
		game   fake
		budget int64
		stop   int
		reason Reason
		spent  int64
		level  int
	}{
		{"budget is a ceiling", fake{most: 50, price: 7, purse: 1000, perLevel: 3}, 100, 0, Spent, 98, 4},
		{"budget fits exactly", fake{most: 50, price: 10, purse: 1000, perLevel: 3}, 100, 0, Spent, 100, 3},
		{"budget below one try", fake{most: 50, price: 157, purse: 1000, perLevel: 1}, 100, 0, Spent, 0, 0},
		{"purse is smaller", fake{most: 50, price: 10, purse: 35, perLevel: 3}, 100, 0, NoGold, 30, 1},
		{"highest level", fake{most: 2, price: 10, purse: 1000, perLevel: 1}, 100, 0, Highest, 20, 2},
		{"chosen level", fake{most: 50, price: 10, purse: 1000, perLevel: 2}, 100, 3, Target, 60, 3},
		{"refused try", fake{most: 50, price: 10, purse: 1000, perLevel: 2, refuses: true}, 100, 0, Blocked, 0, 0},
		{"free tries that change nothing", fake{most: 50, purse: 1000, perLevel: 2, refuses: true}, 100, 0, Blocked, 0, 0},
		{"blocked before", fake{most: 50, price: 10, purse: 1000, perLevel: 2, lookErr: blocked}, 100, 0, Blocked, 0, 0},
		{"took more than its price", fake{most: 50, price: 10, extra: 1, purse: 1000, perLevel: 2}, 100, 0, Blocked, 11, 0},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			game, had := c.game, c.game.purse
			first, _ := game.Look(0)
			run, err := New(c.budget, c.stop, first)
			if err != nil {
				t.Fatal(err)
			}
			run.Advance(&game, never)
			if run.Reason != c.reason || run.Spent != c.spent || run.Level != c.level {
				t.Fatalf("reason %q spent %d level %d, want %q %d %d", run.Reason, run.Spent, run.Level, c.reason, c.spent, c.level)
			}
			if had-game.purse != run.Spent {
				t.Fatalf("purse lost %d, run says %d", had-game.purse, run.Spent)
			}
		})
	}
}

func TestRunPausesAndGoesOn(t *testing.T) {
	game := fake{most: 50, price: 10, purse: 1000, perLevel: 2}
	first, _ := game.Look(0)
	run, _ := New(100, 0, first)
	calls := 0
	for run.Reason == Going {
		run.Advance(&game, func(tries int) bool { return tries >= 3 })
		calls++
	}
	if run.Spent != 100 || run.Tries != 10 || calls != 4 {
		t.Fatalf("spent %d tries %d calls %d", run.Spent, run.Tries, calls)
	}
}

func TestBadBudget(t *testing.T) {
	for _, budget := range []int64{0, -5, MostGold + 1} {
		if _, err := New(budget, 0, Step{}); !errors.Is(err, ErrBadBudget) {
			t.Fatalf("%d: %v", budget, err)
		}
	}
}
