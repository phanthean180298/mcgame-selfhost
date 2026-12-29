// What the next step of one war spirit costs in gold. The last two digits of a template are its level.
package warsprite

import (
	"context"
	"errors"
	"fmt"

	"mcgame-server/internal/domain/autorise"
	domainwsp "mcgame-server/internal/domain/warsprite"
)

const (
	levelDigits = 100
	mostSteps   = 100
)

func (s *Service) AutoRise(ctx context.Context, charID int64, kind, index int) (autorise.View, error) {
	if s.data == nil {
		return autorise.View{}, errors.New("warsprite: gamedata manager not configured")
	}
	if !domainwsp.ValidKind(kind) {
		return autorise.View{}, domainwsp.ErrInvalidKind
	}
	if !domainwsp.ValidIndex(index) {
		return autorise.View{}, domainwsp.ErrInvalidIndex
	}
	state, err := s.GetState(ctx, charID)
	if err != nil {
		return autorise.View{}, err
	}
	id, err := state.Get(kind, index)
	if err != nil {
		return autorise.View{}, err
	}
	current := s.data.GetWarSprite(int(id))
	if current == nil {
		return autorise.View{}, domainwsp.ErrTemplateNotFound
	}
	char, err := s.loadCharacter(ctx, charID)
	if err != nil {
		return autorise.View{}, err
	}
	level, left := int(id)%levelDigits, 0
	for step := current; !domainwsp.IsMaxed(step) && left < mostSteps; left++ {
		step = s.data.GetWarSprite(domainwsp.NextID(step))
	}
	return autorise.View{Level: level, Most: level + left, Price: int64(domainwsp.GoldCost(current)), Purse: char.Gold, Mark: fmt.Sprint(id)}, nil
}
