// Requests of players to join a group. A leader can only add someone who asked
// for it, because a member of a group can no longer walk on their own.

package group

import (
	"context"
	"errors"
	"time"

	"mcgame-server/internal/domain/group"
)

const requestLifetime = 10 * time.Minute

var ErrNoRequest = errors.New("this player did not ask to join")

type joinRequest struct {
	groupID  int64
	joinerID int64
}

func (s *Service) Request(groupID int64, joinerID int64) {
	s.mutex.Lock()
	defer s.mutex.Unlock()
	now := s.nowFn()
	for request, askedAt := range s.requests {
		if now.Sub(askedAt) > requestLifetime {
			delete(s.requests, request)
		}
	}
	s.requests[joinRequest{groupID, joinerID}] = now
}

func (s *Service) AcceptRequest(ctx context.Context, leaderID int64, joinerID int64) (*group.Group, error) {
	g, _ := s.repo.FindByMember(ctx, leaderID)
	if g == nil {
		return nil, ErrGroupNotFound
	}
	if g.LeaderID != leaderID {
		return nil, ErrNotLeader
	}
	if !s.takeRequest(g.ID, joinerID) {
		return nil, ErrNoRequest
	}
	if existing, _ := s.repo.FindByMember(ctx, joinerID); existing != nil {
		return nil, ErrAlreadyInGroup
	}
	return s.Join(ctx, leaderID, joinerID)
}

func (s *Service) takeRequest(groupID int64, joinerID int64) bool {
	s.mutex.Lock()
	defer s.mutex.Unlock()
	request := joinRequest{groupID, joinerID}
	askedAt, asked := s.requests[request]
	delete(s.requests, request)
	return asked && s.nowFn().Sub(askedAt) <= requestLifetime
}
