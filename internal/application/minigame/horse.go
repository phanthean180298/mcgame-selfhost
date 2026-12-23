// Open-sourced by BaoLT

// Horse race: two commands a round, over a track of three lanes. A stone stops the horse in front of it,
// a pit stops it inside, and a radish lets it fly five cells. Fewer rounds give more points.
package minigame

import "context"

const (
	horseKey       = "horse"
	horseGoal      = 102
	horseLanes     = 3
	horseFly       = 5
	horseJump      = 3
	horseSprint    = 10
	HorseSprintFee = 50
	horseFullMark  = 100
	horseFreeRound = 10
	horseRoundMark = 3
	horseLeastMark = 10
)

const (
	horseUp = iota + 1
	horseDown
	horseFaster
	horseSlower
	horseLeap
	horseFlight
)

type Horse struct {
	Track  int            `json:"track"`
	Cell   int            `json:"cell"`
	Lane   int            `json:"lane"`
	Speed  int            `json:"speed"`
	Rounds int            `json:"rounds"`
	Eaten  []map[int]bool `json:"eaten"`
	Done   bool           `json:"done"`
	Paid   bool           `json:"paid"`
}

type HorseStep struct {
	Kind, Cells, LaneFrom, LaneTo, SpeedFrom, SpeedTo int
	Stone, Pit, Radish                                bool
}

func (h Horse) Score() int {
	if !h.Done {
		return 0
	}
	return max(horseLeastMark, horseFullMark-max(0, h.Rounds-horseFreeRound)*horseRoundMark)
}

func (h *Horse) at(lane, cell int) int {
	thing := tracks[h.Track-1][lane-1][cell]
	if thing == trackRadish && h.Eaten[lane-1][cell] {
		return 0
	}
	return thing
}

func (h *Horse) run(step *HorseStep, cells int, over bool) (radish bool) {
	for moved := 1; moved <= cells; moved++ {
		cell := h.Cell + 1
		if cell > horseGoal {
			break
		}
		thing := h.at(h.Lane, cell)
		if thing == trackStone && !over {
			step.Stone, h.Speed = true, 1
			break
		}
		h.Cell = cell
		step.Cells++
		if thing == trackPit && (!over || moved == cells) {
			step.Pit, h.Speed = true, 1
			break
		}
		if thing == trackRadish && !over {
			h.Eaten[h.Lane-1][cell] = true
			step.Radish = true
			return true
		}
	}
	return false
}

func (h *Horse) command(kind int) []HorseStep {
	step := HorseStep{Kind: kind, LaneFrom: h.Lane, SpeedFrom: h.Speed}
	fly := false
	switch kind {
	case horseUp, horseDown:
		lane := h.Lane + 1
		if kind == horseUp {
			lane = h.Lane - 1
		}
		h.Speed = max(1, h.Speed-1)
		if lane < 1 || lane > horseLanes {
			break
		}
		if h.at(lane, h.Cell) == trackStone {
			step.Stone, h.Speed = true, 1
			break
		}
		h.Lane = lane
	case horseFaster:
		h.Speed++
		fly = h.run(&step, h.Speed, false)
	case horseSlower:
		h.Speed = max(1, h.Speed-1)
		fly = h.run(&step, h.Speed, false)
	case horseLeap:
		h.Speed = max(1, h.Speed-2)
		h.leap(&step)
	}
	step.LaneTo, step.SpeedTo = h.Lane, h.Speed
	if !fly {
		return []HorseStep{step}
	}
	step.Radish = false
	flight := HorseStep{Kind: horseFlight, LaneFrom: h.Lane, LaneTo: h.Lane, SpeedFrom: h.Speed, Radish: true}
	h.run(&flight, horseFly, true)
	flight.SpeedTo = h.Speed
	return []HorseStep{step, flight}
}

func (h *Horse) leap(step *HorseStep) {
	for moved := 1; moved <= horseJump; moved++ {
		cell := h.Cell + 1
		if cell > horseGoal {
			return
		}
		thing := h.at(h.Lane, cell)
		if thing == trackStone {
			step.Stone, h.Speed = true, 1
			return
		}
		h.Cell = cell
		step.Cells++
		if thing == trackPit && moved == horseJump {
			step.Pit, h.Speed = true, 1
		}
	}
}

func (s *Service) changeHorse(ctx context.Context, charID int64, edit func(*Horse) error) (Horse, error) {
	return change(ctx, s, charID, horseKey, func(h *Horse) error {
		if h.Track == 0 {
			*h = Horse{Track: s.roll(len(tracks)) + 1, Lane: 2, Speed: 1, Eaten: []map[int]bool{{}, {}, {}}}
		}
		return edit(h)
	})
}

func (s *Service) Horse(ctx context.Context, charID int64) (Horse, error) {
	return s.changeHorse(ctx, charID, func(*Horse) error { return nil })
}

func (s *Service) RunHorse(ctx context.Context, charID int64, commands []int) (Horse, []HorseStep, error) {
	steps := []HorseStep{}
	horse, err := s.changeHorse(ctx, charID, func(h *Horse) error {
		if h.Done {
			return ErrFinished
		}
		if len(commands) != 2 {
			return ErrMove
		}
		for _, kind := range commands {
			if kind < horseUp || kind > horseLeap {
				return ErrMove
			}
			steps = append(steps, h.command(kind)...)
		}
		h.Rounds++
		h.Done = h.Cell >= horseGoal
		return nil
	})
	return horse, steps, err
}

func (s *Service) SprintHorse(ctx context.Context, charID int64) (Horse, error) {
	return s.changeHorse(ctx, charID, func(h *Horse) error {
		if h.Done {
			return ErrFinished
		}
		h.Cell = min(h.Cell+horseSprint, horseGoal)
		h.Done = h.Cell >= horseGoal
		return nil
	})
}

func (s *Service) FinishHorse(ctx context.Context, charID int64) (Horse, error) {
	return s.changeHorse(ctx, charID, func(h *Horse) error {
		if !h.Done || h.Paid {
			return ErrNoAward
		}
		h.Paid = true
		return nil
	})
}
