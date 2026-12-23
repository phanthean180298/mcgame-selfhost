// Open-sourced by BaoLT

// Automatic walk on the Secret Realm board: one plain die every two minutes while the panel is open.
package treasurehunt

import "context"

func (s *Service) StartAuto(ctx context.Context, charID int64, rolls int) (State, error) {
	return s.change(ctx, charID, func(state *State) error {
		if err := state.ready(); err != nil {
			return err
		}
		if rolls < 1 || rolls > state.Plain {
			return ErrDice
		}
		state.Auto, state.NextAt = rolls, s.now().Add(autoPause).UnixMilli()
		return nil
	})
}

func (s *Service) StopAuto(ctx context.Context, charID int64) (State, error) {
	return s.change(ctx, charID, func(state *State) error {
		state.Auto, state.NextAt = 0, 0
		return nil
	})
}

func (s *Service) AutoRoll(ctx context.Context, charID int64, hurry bool) (steps int, state State, err error) {
	state, err = s.change(ctx, charID, func(state *State) error {
		if state.Auto < 1 {
			return ErrChoice
		}
		if state.Moving {
			return ErrMoving
		}
		if state.Plain < 1 {
			return ErrDice
		}
		if !hurry && s.now().Add(autoSlack).UnixMilli() < state.NextAt {
			return ErrEarly
		}
		state.Effect, state.Until = noneEffect, 0
		state.Plain--
		steps = s.walk(state, 1+s.roll(dieSides))
		return nil
	})
	return steps, state, err
}
