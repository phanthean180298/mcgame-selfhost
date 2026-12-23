// Open-sourced by BaoLT

// The four festival games. The client plays them on its own and only reports the result, so the server
// limits what a day can pay: free plays, bought plays and one reward for each finished play. The race is
// the only game that pays the loser, and the only one that pays on the way.
package minigame

import "context"

const (
	Race           = "speed"
	raceStepsPaid  = 20
	raceLastSquare = 49
)

type Rule struct {
	Free, Max, Price int
}

var rules = map[string]Rule{
	"TwoSame":     {3, 8, 5},
	"hideAndSeek": {3, 8, 5},
	"magicPower":  {3, 8, 7},
	Race:          {1, 3, 10},
}

var raceSquares = map[int]string{
	2: "exp", 4: "money", 6: "step", 8: "exp", 9: "goods", 10: "money", 13: "exp", 14: "step",
	16: "money", 18: "exp", 21: "goods", 23: "money", 26: "exp", 28: "step", 30: "exp", 35: "money",
	37: "goods", 39: "exp", 40: "step", 45: "exp", 46: "money",
}

type Festival struct {
	Wins      int  `json:"wins"`
	Losses    int  `json:"losses"`
	Added     int  `json:"added"`
	Unclaimed bool `json:"unclaimed"`
	Won       bool `json:"won"`
	MyStep    int  `json:"myStep"`
	PCStep    int  `json:"pcStep"`
	StepsPaid int  `json:"stepsPaid"`
}

func (f Festival) Played() int { return f.Wins + f.Losses }

func (f Festival) Total(game string) int { return rules[game].Free + f.Added }

func (f Festival) open(game string) error {
	if f.Unclaimed {
		return ErrUnclaimed
	}
	if f.Played() >= f.Total(game) {
		return ErrNoPlays
	}
	return nil
}

func FestivalPrice(game string) (int, error) {
	rule, ok := rules[game]
	if !ok {
		return 0, ErrUnknown
	}
	return rule.Price, nil
}

func (s *Service) Festival(ctx context.Context, charID int64, game string) (Festival, error) {
	if _, ok := rules[game]; !ok {
		return Festival{}, ErrUnknown
	}
	return read[Festival](ctx, s, charID, game)
}

func (s *Service) changeFestival(ctx context.Context, charID int64, game string, edit func(*Festival) error) (Festival, error) {
	if _, ok := rules[game]; !ok {
		return Festival{}, ErrUnknown
	}
	return change(ctx, s, charID, game, edit)
}

func (s *Service) FinishFestival(ctx context.Context, charID int64, game string, won bool) (Festival, error) {
	return s.changeFestival(ctx, charID, game, func(f *Festival) error {
		if err := f.open(game); err != nil {
			return err
		}
		if won {
			f.Wins++
		} else {
			f.Losses++
		}
		f.Won, f.Unclaimed = won, won || game == Race
		f.MyStep, f.PCStep, f.StepsPaid = 0, 0, 0
		return nil
	})
}

func (s *Service) AddFestivalPlay(ctx context.Context, charID int64, game string) (Festival, error) {
	return s.changeFestival(ctx, charID, game, func(f *Festival) error {
		if f.Total(game) >= rules[game].Max {
			return ErrTopPlays
		}
		f.Added++
		return nil
	})
}

func (s *Service) TakeFestival(ctx context.Context, charID int64, game string) (won bool, err error) {
	f, err := s.changeFestival(ctx, charID, game, func(f *Festival) error {
		if !f.Unclaimed {
			return ErrNoAward
		}
		f.Unclaimed = false
		return nil
	})
	return f.Won, err
}

func (s *Service) RaceStep(ctx context.Context, charID int64, mine, theirs int) (kind string, paid bool, err error) {
	if mine < 1 || mine > raceLastSquare || theirs < 1 || theirs > raceLastSquare {
		return "", false, ErrMove
	}
	kind = raceSquares[mine]
	_, err = s.changeFestival(ctx, charID, Race, func(f *Festival) error {
		if err := f.open(Race); err != nil {
			return err
		}
		f.MyStep, f.PCStep = mine, theirs
		paid = kind != "" && kind != "step" && f.StepsPaid < raceStepsPaid
		if paid {
			f.StepsPaid++
		}
		return nil
	})
	return kind, paid && err == nil, err
}
