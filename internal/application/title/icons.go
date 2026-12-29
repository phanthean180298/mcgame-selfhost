// The states of titles as icons in the row of long buffs, as LongBuffCanvas of the original draws them. The worn lasting
// title is icon 0: setTitle answers with it, and the client takes 0 away when nothing is worn. Every title with an end is
// an icon of its own with the time it has left, whether it is shown or not. The icons have no row in
// player.character_buffs: the owned titles are the only truth, and the numbers of the icons lie far above stored buffs.
package title

import (
	"context"
	"strconv"
	"time"

	domainbuff "mcgame-server/internal/domain/buff"
)

const (
	wornIcon  int64 = 0
	timedIcon int64 = 2_100_000_000
	timedKind       = 2
)

type Owned struct {
	TitleID   int
	Obtained  time.Time
	ExpiresAt *time.Time
}

func (s *Service) Icons(ctx context.Context, characterID int64) (map[string]any, error) {
	out := map[string]any{}
	worn, err := s.repo.GetActiveTitle(ctx, characterID)
	if err != nil {
		return nil, err
	}
	if icon := s.wornIcon(worn); icon != nil {
		out[strconv.FormatInt(wornIcon, 10)] = icon
	}
	owned, err := s.repo.ListOwned(ctx, characterID)
	if err != nil {
		return nil, err
	}
	now := time.Now()
	for _, one := range owned {
		if icon := s.timedIcon(one, now); icon != nil {
			out[strconv.FormatInt(timedIcon+int64(one.TitleID), 10)] = icon
		}
	}
	return out, nil
}

func (s *Service) TimedIcon(ctx context.Context, characterID int64, titleID int) (map[string]any, error) {
	owned, err := s.repo.ListOwned(ctx, characterID)
	if err != nil {
		return nil, err
	}
	for _, one := range owned {
		if one.TitleID == titleID {
			return s.timedIcon(one, time.Now()), nil
		}
	}
	return nil, nil
}

func (s *Service) wornIcon(titleID int) map[string]any {
	state := s.stateOf(titleID)
	if state == 0 {
		return nil
	}
	return map[string]any{"id": wornIcon, "bid": state, "type": domainbuff.TypePermanent}
}

func (s *Service) timedIcon(one Owned, now time.Time) map[string]any {
	if s.gameData == nil {
		return nil
	}
	template := s.gameData.GetTitle(one.TitleID)
	state := s.stateOf(one.TitleID)
	if template == nil || int(template.K) != timedKind || state == 0 {
		return nil
	}
	icon := map[string]any{"id": timedIcon + int64(one.TitleID), "bid": state, "type": domainbuff.TypePermanent}
	if one.ExpiresAt == nil {
		return icon
	}
	if !one.ExpiresAt.After(now) {
		return nil
	}
	icon["type"] = domainbuff.TypeTimed
	icon["timeAll"] = int(one.ExpiresAt.Sub(one.Obtained) / time.Second)
	icon["addTime"] = one.Obtained.Unix()
	icon["timeLeft"] = int(one.ExpiresAt.Sub(now) / time.Second)
	icon["ineffectiveTime"] = one.ExpiresAt.UnixMilli()
	return icon
}

func (s *Service) stateOf(titleID int) int {
	if s.gameData == nil || titleID <= 0 {
		return 0
	}
	state := buffIDOf(s.gameData.GetTitle(titleID))
	if state <= 0 || s.gameData.GetBuff(state) == nil {
		return 0
	}
	return state
}
