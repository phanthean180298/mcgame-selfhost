// What the next level of a guard beast and the next safe feather stage of a pet cost in gold.
package pet

import (
	"context"
	"fmt"
	"strconv"

	"mcgame-server/internal/domain/autorise"
	pkgerrors "mcgame-server/pkg/errors"
)

func (s *Service) AutoRiseGuard(ctx context.Context, charID int64, sid int) (autorise.View, error) {
	if sid < 0 || sid > petGuardWarBeasts {
		return autorise.View{}, pkgerrors.ErrInvalidInput
	}
	char, state, err := s.loadPetGuardCharacterState(ctx, charID)
	if err != nil {
		return autorise.View{}, err
	}
	level := state.LvData[strconv.Itoa(sid)]
	view := autorise.View{Level: level, Most: petGuardWarBeastMax, Purse: char.Gold, Mark: fmt.Sprint(level)}
	if sid == 0 {
		view.Most = petGuardHolyMax
	}
	if view.Done() {
		return view, nil
	}
	_, gold, err := s.petGuardPrice(sid, level)
	if err == nil && gold <= 0 {
		err = pkgerrors.ErrInvalidInput
	}
	view.Price = int64(gold)
	return view, err
}

func (s *Service) AutoRiseFeather(ctx context.Context, charID, petID int64) (autorise.View, error) {
	p, err := s.FindOwnedPet(ctx, charID, petID)
	if err != nil {
		return autorise.View{}, err
	}
	stage, ok := p.Feather()
	if !ok {
		return autorise.View{}, ErrCannotEvolve
	}
	step, most := stage.Steps()
	view := autorise.View{Level: step, Most: most, Mark: fmt.Sprint(step)}
	if !stage.Last() {
		view.Price = stage.Gold()
	}
	return view, nil
}
