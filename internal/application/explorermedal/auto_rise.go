// How far the medal is and how much its bar still needs for the next level.
package explorermedal

import (
	"context"
	"errors"
	"fmt"

	"mcgame-server/internal/domain/autorise"
)

func (s *Service) AutoRise(ctx context.Context, charID int64) (autorise.View, int, error) {
	medal, err := s.GetState(ctx, charID)
	if err != nil {
		return autorise.View{}, 0, err
	}
	view := autorise.View{Level: medal.Level, Most: MaxMedalLevel, Mark: fmt.Sprint(medal.Level, medal.Progress)}
	cost, err := s.nextCost(medal.Level)
	if errors.Is(err, ErrAtMaxLevel) {
		view.Most = medal.Level
		return view, 0, nil
	}
	return view, cost - medal.Progress, err
}
