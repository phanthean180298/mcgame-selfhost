// The end of a search for a group. A search is over once its appointed time has passed: the group stays
// together without it, and a leader who is still alone has no group any more. Nothing runs on a clock,
// a search that is over is closed by whoever looks at it next.
package group

import (
	"context"

	domaingroup "mcgame-server/internal/domain/group"
)

func (s *Service) closePastRoom(ctx context.Context, current *domaingroup.Group) error {
	if current == nil || !current.RoomOpen || s.nowFn().Before(current.ScheduledAt) {
		return nil
	}
	current.RoomOpen = false
	current.Applications = nil
	if len(current.Members) <= 1 {
		return s.repo.Delete(ctx, current.ID)
	}
	return s.repo.Update(ctx, current)
}
