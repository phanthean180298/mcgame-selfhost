package group

import (
	"context"
	"testing"
	"time"
)

func TestRoomClosesWhenItsTimeHasPassed(t *testing.T) {
	ctx := context.Background()
	now := time.Date(2026, 4, 12, 10, 0, 0, 0, time.UTC)
	service := newRoomTestService(now)
	room, err := service.CreateRoom(ctx, 1001, roomRequest(now, 60))
	if err != nil {
		t.Fatal(err)
	}
	service.nowFn = func() time.Time { return now.Add(31 * time.Minute) }

	if _, _, err := service.ApplyToRoom(ctx, 1002, 60, room.ID); err != ErrRoomNotFound {
		t.Fatalf("applying to a past room: %v, want %v", err, ErrRoomNotFound)
	}
	rooms, blocked, err := service.ListRooms(ctx, 1001)
	if err != nil || len(rooms) != 0 || blocked {
		t.Fatalf("rooms = %d, blocked = %v, err = %v, want none", len(rooms), blocked, err)
	}
	if group, _ := service.GetGroupByMember(ctx, 1001); group != nil {
		t.Fatalf("a leader who stayed alone still has group %d", group.ID)
	}
	later := now.Add(31 * time.Minute)
	if _, err := service.CreateRoom(ctx, 1001, roomRequest(later, 60)); err != nil {
		t.Fatalf("a new search after the old one: %v", err)
	}
}

func TestGroupStaysTogetherAfterItsRoomClosed(t *testing.T) {
	ctx := context.Background()
	now := time.Date(2026, 4, 12, 10, 0, 0, 0, time.UTC)
	service := newRoomTestService(now)
	room, err := service.CreateRoom(ctx, 1001, roomRequest(now, 60))
	if err != nil {
		t.Fatal(err)
	}
	if _, _, err := service.ApplyToRoom(ctx, 1002, 60, room.ID); err != nil {
		t.Fatal(err)
	}
	if _, err := service.AcceptRoomApply(ctx, 1001, 1002); err != nil {
		t.Fatal(err)
	}
	service.nowFn = func() time.Time { return now.Add(time.Hour) }

	if _, open, err := service.GetMyRoom(ctx, 1002); err != nil || open {
		t.Fatalf("open = %v, err = %v, want a closed room", open, err)
	}
	group, err := service.GetGroupByMember(ctx, 1002)
	if err != nil || group == nil || len(group.Members) != 2 {
		t.Fatalf("group = %+v, err = %v, want both members", group, err)
	}
}
