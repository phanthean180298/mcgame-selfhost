// Bonds need a remembered invitation, levels are reported once, and leaving clears both sides.
package mentor

import (
	"context"
	"errors"
	"testing"

	"mcgame-server/internal/domain/character"
)

type memoryStates struct {
	versions map[int64]int
	raw      map[int64][]byte
}

func (m *memoryStates) Get(_ context.Context, id int64, _ string) (int, []byte, error) {
	return m.versions[id], m.raw[id], nil
}

func (m *memoryStates) Save(_ context.Context, id int64, _ string, version int, state []byte) (bool, error) {
	if m.versions[id] != version {
		return false, nil
	}
	m.versions[id]++
	m.raw[id] = state
	return true, nil
}

type roster map[int64]*character.Character

func (r roster) FindByID(_ context.Context, id int64) (*character.Character, error) {
	return r[id], nil
}

func newMentor() (*Service, roster) {
	people := roster{
		1: {ID: 1, Name: "Teacher", Level: 60},
		2: {ID: 2, Name: "Student", Level: 10},
		3: {ID: 3, Name: "Young", Level: 20},
	}
	return NewService(&memoryStates{versions: map[int64]int{}, raw: map[int64][]byte{}}, people), people
}

func TestBondNeedsTheRightInvitation(t *testing.T) {
	ctx := context.Background()
	s, people := newMentor()
	if _, _, err := s.Accept(ctx, 1, 2, false); !errors.Is(err, ErrNoInvite) {
		t.Fatalf("accept without invitation: %v", err)
	}
	if err := s.Invite(ctx, people[1], people[2], true); err != nil {
		t.Fatal(err)
	}
	if _, _, err := s.Accept(ctx, 1, 2, false); !errors.Is(err, ErrNoInvite) {
		t.Fatalf("inviter accepted the own invitation: %v", err)
	}
	if _, _, err := s.Accept(ctx, 2, 1, true); err != nil {
		t.Fatal(err)
	}
	if err := s.Invite(ctx, people[1], people[2], true); !errors.Is(err, ErrHasTeacher) {
		t.Fatalf("second teacher: %v", err)
	}
}

func TestInviteRefusals(t *testing.T) {
	ctx := context.Background()
	s, people := newMentor()
	if err := s.Invite(ctx, people[3], people[2], true); !errors.Is(err, ErrFull) {
		t.Fatalf("teacher under level 30: %v", err)
	}
	if err := s.Invite(ctx, people[2], people[1], false); !errors.Is(err, ErrLevel) {
		t.Fatalf("lower teacher: %v", err)
	}
	if err := s.Invite(ctx, people[1], people[1], true); err == nil {
		t.Fatal("own student")
	}
}

func TestReportCountsEachLevelOnce(t *testing.T) {
	ctx := context.Background()
	s, people := newMentor()
	_ = s.Invite(ctx, people[1], people[2], false)
	if _, _, err := s.Accept(ctx, 1, 2, false); err != nil {
		t.Fatal(err)
	}
	if _, _, err := s.Report(ctx, people[2]); !errors.Is(err, ErrNothingToTell) {
		t.Fatalf("report without new level: %v", err)
	}
	people[2].Level = 12
	_, theirs, err := s.Report(ctx, people[2])
	if err != nil || theirs.Points != 26775+28050 {
		t.Fatalf("points %d, %v", theirs.Points, err)
	}
	if _, _, err := s.Report(ctx, people[2]); !errors.Is(err, ErrNothingToTell) {
		t.Fatalf("same level twice: %v", err)
	}
	if _, err := s.RaiseRank(ctx, people[1]); !errors.Is(err, ErrNotEnoughPoints) {
		t.Fatalf("rank too early: %v", err)
	}
	people[2].Level = 40
	if _, _, err := s.Report(ctx, people[2]); err != nil {
		t.Fatal(err)
	}
	if record, err := s.RaiseRank(ctx, people[1]); err != nil || record.Rank != 2 {
		t.Fatalf("rank %d, %v", record.Rank, err)
	}
}

func TestLeavingClearsBothSides(t *testing.T) {
	ctx := context.Background()
	s, people := newMentor()
	for _, leave := range []func() error{
		func() error { _, err := s.LeaveTeacher(ctx, people[2]); return err },
		func() error { _, err := s.DismissStudent(ctx, people[1], 2); return err },
	} {
		_ = s.Invite(ctx, people[1], people[2], true)
		if _, _, err := s.Accept(ctx, 2, 1, true); err != nil {
			t.Fatal(err)
		}
		if err := leave(); err != nil {
			t.Fatal(err)
		}
		teacher, _ := s.Get(ctx, people[1])
		student, _ := s.Get(ctx, people[2])
		if len(teacher.Students) != 0 || student.TeacherID != 0 {
			t.Fatalf("left over: %+v %+v", teacher, student)
		}
	}
}
