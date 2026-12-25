// Invitations and requests to join a group. Nobody becomes a member before both
// sides agreed, because a member can no longer walk on their own.

package group

import (
	"context"
	"errors"
	"time"

	"mcgame-server/internal/domain/group"
)

const pendingLifetime = 10 * time.Minute

var (
	ErrNoRequest    = errors.New("this player did not ask to join")
	ErrNoInvitation = errors.New("there is no invitation from this player")
)

type pendingJoin struct {
	leaderID  int64
	joinerID  int64
	isRequest bool
}

func (s *Service) Invite(ctx context.Context, leaderID int64, targetID int64) (*group.Group, error) {
	g, _ := s.repo.FindByMember(ctx, leaderID)
	if g != nil && g.LeaderID != leaderID {
		return g, ErrNotLeader
	}
	if existing, _ := s.repo.FindByMember(ctx, targetID); existing != nil {
		return g, ErrAlreadyInGroup
	}
	if g != nil && len(g.Members) >= MaxGroupMembers {
		return g, ErrGroupFull
	}
	s.keepPending(pendingJoin{leaderID: leaderID, joinerID: targetID})
	return g, nil
}

func (s *Service) AcceptInvite(ctx context.Context, leaderID int64, joinerID int64) (*group.Group, error) {
	if !s.takePending(pendingJoin{leaderID: leaderID, joinerID: joinerID}) {
		return nil, ErrNoInvitation
	}
	g, _ := s.repo.FindByMember(ctx, leaderID)
	if g != nil {
		return s.joinAgreed(ctx, g, leaderID, joinerID)
	}
	if existing, _ := s.repo.FindByMember(ctx, joinerID); existing != nil {
		return nil, ErrAlreadyInGroup
	}
	if _, err := s.repo.Create(ctx, &group.Group{
		LeaderID: leaderID,
		Members:  []group.Member{{CharID: leaderID, IsLeader: true}},
	}); err != nil {
		return nil, err
	}
	return s.Join(ctx, leaderID, joinerID)
}

func (s *Service) Request(leaderID int64, joinerID int64) {
	s.keepPending(pendingJoin{leaderID: leaderID, joinerID: joinerID, isRequest: true})
}

func (s *Service) AcceptRequest(ctx context.Context, leaderID int64, joinerID int64) (*group.Group, error) {
	if !s.takePending(pendingJoin{leaderID: leaderID, joinerID: joinerID, isRequest: true}) {
		return nil, ErrNoRequest
	}
	g, _ := s.repo.FindByMember(ctx, leaderID)
	if g == nil {
		return nil, ErrGroupNotFound
	}
	return s.joinAgreed(ctx, g, leaderID, joinerID)
}

func (s *Service) joinAgreed(ctx context.Context, g *group.Group, leaderID int64, joinerID int64) (*group.Group, error) {
	if g.LeaderID != leaderID {
		return nil, ErrNotLeader
	}
	if existing, _ := s.repo.FindByMember(ctx, joinerID); existing != nil {
		return nil, ErrAlreadyInGroup
	}
	return s.Join(ctx, leaderID, joinerID)
}

func (s *Service) keepPending(join pendingJoin) {
	s.mutex.Lock()
	defer s.mutex.Unlock()
	now := s.nowFn()
	for other, since := range s.pending {
		if now.Sub(since) > pendingLifetime {
			delete(s.pending, other)
		}
	}
	s.pending[join] = now
}

func (s *Service) takePending(join pendingJoin) bool {
	s.mutex.Lock()
	defer s.mutex.Unlock()
	since, isPending := s.pending[join]
	delete(s.pending, join)
	return isPending && s.nowFn().Sub(since) <= pendingLifetime
}
