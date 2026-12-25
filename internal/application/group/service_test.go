// Open-sourced by BaoLT

package group

import (
	"context"
	"errors"
	"testing"

	domaingroup "mcgame-server/internal/domain/group"
	memorygroup "mcgame-server/internal/infrastructure/persistence/memory"
)

func TestLeave_DisbandsTwoMemberGroup(t *testing.T) {
	repo := memorygroup.NewGroupRepository()
	service := NewService(repo)

	created, err := repo.Create(context.Background(), &domaingroup.Group{
		LeaderID: 1,
		Members: []domaingroup.Member{
			{CharID: 1, IsLeader: true},
			{CharID: 2},
		},
	})
	if err != nil {
		t.Fatalf("Create() error = %v", err)
	}

	groupInfo, oldGroup, err := service.Leave(context.Background(), 1)
	if err != nil {
		t.Fatalf("Leave() error = %v", err)
	}
	if groupInfo != nil {
		t.Fatalf("Leave() group = %#v, want nil disbanded group", groupInfo)
	}
	if oldGroup == nil || len(oldGroup.Members) != 2 {
		t.Fatalf("Leave() oldGroup = %#v, want previous two-member group", oldGroup)
	}

	remaining, err := repo.FindByMember(context.Background(), 2)
	if err != nil {
		t.Fatalf("FindByMember() error = %v", err)
	}
	if remaining != nil {
		t.Fatalf("remaining member group = %#v, want nil after disband", remaining)
	}

	found, err := repo.FindByID(context.Background(), created.ID)
	if err != nil {
		t.Fatalf("FindByID() error = %v", err)
	}
	if found != nil {
		t.Fatalf("FindByID() = %#v, want nil deleted group", found)
	}
}

func TestLeave_PromotesLeaderAndClearsAFK(t *testing.T) {
	repo := memorygroup.NewGroupRepository()
	service := NewService(repo)

	created, err := repo.Create(context.Background(), &domaingroup.Group{
		LeaderID: 1,
		Members: []domaingroup.Member{
			{CharID: 1, IsLeader: true},
			{CharID: 2, AFK: true},
			{CharID: 3},
		},
	})
	if err != nil {
		t.Fatalf("Create() error = %v", err)
	}

	groupInfo, oldGroup, err := service.Leave(context.Background(), 1)
	if err != nil {
		t.Fatalf("Leave() error = %v", err)
	}
	if oldGroup != nil {
		t.Fatalf("Leave() oldGroup = %#v, want nil on leader promotion", oldGroup)
	}
	if groupInfo == nil {
		t.Fatal("Leave() group = nil, want promoted group")
	}
	if groupInfo.ID != created.ID {
		t.Fatalf("Leave() group.ID = %d, want %d", groupInfo.ID, created.ID)
	}
	if groupInfo.LeaderID != 2 {
		t.Fatalf("Leave() LeaderID = %d, want 2", groupInfo.LeaderID)
	}
	if len(groupInfo.Members) != 2 {
		t.Fatalf("Leave() members = %d, want 2", len(groupInfo.Members))
	}
	if !groupInfo.Members[0].IsLeader {
		t.Fatalf("Leave() promoted member leader flag = false, want true")
	}
	if groupInfo.Members[0].AFK {
		t.Fatalf("Leave() promoted leader AFK = true, want false")
	}
}

func invited(service *Service, leaderID, targetID int64) (*domaingroup.Group, error) {
	if g, err := service.Invite(context.Background(), leaderID, targetID); err != nil {
		return g, err
	}
	return service.Join(context.Background(), leaderID, targetID)
}

func TestInvite_WaitsForTheAnswer(t *testing.T) {
	repo := memorygroup.NewGroupRepository()
	service := NewService(repo)

	groupInfo, err := service.Invite(context.Background(), 1, 2)
	if err != nil {
		t.Fatalf("Invite() error = %v", err)
	}
	if len(groupInfo.Members) != 1 || groupInfo.Members[0].CharID != 1 {
		t.Fatalf("Invite() members = %#v, want only the leader", groupInfo.Members)
	}
	if target, _ := repo.FindByMember(context.Background(), 2); target != nil {
		t.Fatal("the invited player is in a group before the answer")
	}
}

func TestInvite_RefusesSomeoneWithAGroup(t *testing.T) {
	service := NewService(memorygroup.NewGroupRepository())
	if _, err := invited(service, 1, 2); err != nil {
		t.Fatalf("invited() error = %v", err)
	}
	if _, err := service.Invite(context.Background(), 3, 2); !errors.Is(err, ErrAlreadyInGroup) {
		t.Fatalf("Invite() error = %v, want %v", err, ErrAlreadyInGroup)
	}
}

func TestAcceptRequest_NeedsARequest(t *testing.T) {
	service := NewService(memorygroup.NewGroupRepository())
	g, err := service.Invite(context.Background(), 1, 9)
	if err != nil {
		t.Fatalf("Invite() error = %v", err)
	}
	if _, err := service.AcceptRequest(context.Background(), 1, 2); !errors.Is(err, ErrNoRequest) {
		t.Fatalf("AcceptRequest() error = %v, want %v", err, ErrNoRequest)
	}
	service.Request(g.ID, 2)
	joined, err := service.AcceptRequest(context.Background(), 1, 2)
	if err != nil {
		t.Fatalf("AcceptRequest() error = %v", err)
	}
	if len(joined.Members) != 2 {
		t.Fatalf("AcceptRequest() members = %d, want 2", len(joined.Members))
	}
}
