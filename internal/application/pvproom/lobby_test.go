// Open-sourced by BaoLT

// Room rules: who may enter, who may start, how rooms are matched and how points are counted.
package pvproom

import (
	"errors"
	"testing"
)

func player(id int64) Member { return Member{ID: id, Name: "p", Level: 100} }

func TestRoomEntry(t *testing.T) {
	lobby := NewLobby()
	if _, err := lobby.Create(Member{ID: 9, Level: 49}); !errors.Is(err, ErrLevel) {
		t.Fatalf("low level: %v", err)
	}
	room, err := lobby.Create(player(1))
	if err != nil {
		t.Fatal(err)
	}
	if _, err := lobby.Create(player(1)); !errors.Is(err, ErrInRoom) {
		t.Fatalf("second room: %v", err)
	}
	if _, err := lobby.SetPassword(1, "0123"); err != nil {
		t.Fatal(err)
	}
	if _, err := lobby.Join(room.ID, "", false, player(2)); !errors.Is(err, ErrPassword) {
		t.Fatalf("no password: %v", err)
	}
	for id, invited := range map[int64]bool{2: false, 3: true} {
		if _, err := lobby.Join(room.ID, "123", invited, player(id)); err != nil {
			t.Fatal(err)
		}
	}
	if _, err := lobby.Join(room.ID, "123", false, player(4)); !errors.Is(err, ErrFull) {
		t.Fatalf("full room: %v", err)
	}
	if _, err := lobby.Kick(2, 3); !errors.Is(err, ErrLeader) {
		t.Fatalf("kick by member: %v", err)
	}
	left, _ := lobby.Leave(1)
	if len(left.IDs()) != 2 || left.Leader() == 1 {
		t.Fatalf("after the leader left: %+v", left)
	}
	lobby.Leave(2)
	lobby.Leave(3)
	if len(lobby.Rooms()) != 0 {
		t.Fatal("empty room was kept")
	}
}

func TestMatchAndPoints(t *testing.T) {
	lobby := NewLobby()
	first, _ := lobby.Create(player(1))
	second, _ := lobby.Create(player(2))
	if _, err := lobby.Join(first.ID, "", false, player(3)); err != nil {
		t.Fatal(err)
	}
	if _, _, err := lobby.ToggleQueue(1); !errors.Is(err, ErrNotReady) {
		t.Fatalf("not ready: %v", err)
	}
	if _, _, err := lobby.ToggleReady(3); err != nil {
		t.Fatal(err)
	}
	if _, match, err := lobby.ToggleQueue(1); err != nil || match != nil {
		t.Fatalf("first in queue: %v %v", match, err)
	}
	if _, match, _ := lobby.ToggleQueue(2); match != nil {
		t.Fatal("one player matched against two")
	}
	lobby.Leave(3)
	if _, _, err := lobby.ToggleQueue(1); err != nil {
		t.Fatal(err)
	}
	room, _ := lobby.RoomOf(1)
	if !room.Fighting {
		t.Fatalf("not matched: %+v", room)
	}
	if _, _, err := lobby.ToggleQueue(1); !errors.Is(err, ErrQueued) {
		t.Fatalf("queued while fighting: %v", err)
	}
	other, _ := lobby.RoomOf(2)
	scores := lobby.Finish(Match{Left: other, Right: room}, true)
	if len(scores) != 2 || !scores[0].Won || scores[0].After != winPoints || scores[1].After != lossPoints || scores[1].Rank != 2 {
		t.Fatalf("scores = %+v", scores)
	}
	if again, _ := lobby.RoomOf(second.Leader()); again.Fighting {
		t.Fatal("room still fighting")
	}
}
