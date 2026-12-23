// Teacher and student bonds. The student's own record names the teacher, the teacher's record lists the students.
// A bond is only made from an invitation that this server remembers, and only by the invited player.
// From level 30 a player has teacher rank 1. A student reports new levels to the teacher, who gains career points,
// and each level can be reported once. The points per level are the client's basic experience table (a guess).
package mentor

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"strconv"
	"sync"
	"time"

	"mcgame-server/internal/domain/activity"
	"mcgame-server/internal/domain/character"
)

const (
	activityKey     = "mentor"
	teacherMinLevel = 30
	inviteLifetime  = 2 * time.Minute
)

var (
	studentLimits = [...]int{0, 5, 10, 15, 20, 25, 30}
	rankPoints    = [...]int64{0, 200000, 800000, 20000000, 200000000, 1000000000}

	ErrRetry           = errors.New("mentor record changed at the same time")
	ErrNoInvite        = errors.New("no such mentor invitation")
	ErrLevel           = errors.New("teacher level too low")
	ErrHasTeacher      = errors.New("student already has a teacher")
	ErrFull            = errors.New("teacher cannot take another student")
	ErrOwnTeacher      = errors.New("own teacher cannot become a student")
	ErrNoTeacher       = errors.New("no teacher")
	ErrNothingToTell   = errors.New("no new level to report")
	ErrNotEnoughPoints = errors.New("not enough career points")
)

type Student struct {
	Name   string `json:"name"`
	Level  int    `json:"level"`
	Points int64  `json:"points"`
}

type Record struct {
	TeacherID   int64             `json:"teacherId"`
	TeacherName string            `json:"teacherName"`
	Reported    int               `json:"reported"`
	Rank        int               `json:"rank"`
	Points      int64             `json:"points"`
	Students    map[int64]Student `json:"students"`
}

type Characters interface {
	FindByID(ctx context.Context, id int64) (*character.Character, error)
}

type inviteKey struct{ from, to int64 }

type invite struct {
	fromTeacher bool
	expires     time.Time
}

type Service struct {
	states     activity.States
	characters Characters
	now        func() time.Time
	mu         sync.Mutex
	invites    map[inviteKey]invite
}

func NewService(states activity.States, characters Characters) *Service {
	return &Service{states: states, characters: characters, now: time.Now, invites: map[inviteKey]invite{}}
}

func (r Record) LastReport() string {
	return strconv.Itoa(r.Reported) + "|0"
}

func (s Student) LastReport() string {
	return fmt.Sprintf("%d|%d", s.Level, s.Points)
}

func (s *Service) load(ctx context.Context, char *character.Character) (int, Record, error) {
	record := Record{}
	version, raw, err := s.states.Get(ctx, char.ID, activityKey)
	if err != nil {
		return 0, record, fmt.Errorf("load mentor record: %w", err)
	}
	if len(raw) > 0 {
		if err := json.Unmarshal(raw, &record); err != nil {
			return 0, record, fmt.Errorf("read mentor record: %w", err)
		}
	}
	if record.Students == nil {
		record.Students = map[int64]Student{}
	}
	if record.Rank == 0 && char.Level >= teacherMinLevel {
		record.Rank = 1
	}
	return version, record, nil
}

func (s *Service) save(ctx context.Context, charID int64, version int, record Record) error {
	raw, err := json.Marshal(record)
	if err != nil {
		return fmt.Errorf("write mentor record: %w", err)
	}
	saved, err := s.states.Save(ctx, charID, activityKey, version, raw)
	if err != nil {
		return fmt.Errorf("save mentor record: %w", err)
	}
	if !saved {
		return ErrRetry
	}
	return nil
}

func (s *Service) Get(ctx context.Context, char *character.Character) (Record, error) {
	_, record, err := s.load(ctx, char)
	return record, err
}

func (s *Service) check(ctx context.Context, teacher, student *character.Character) error {
	_, theirs, err := s.load(ctx, teacher)
	if err != nil {
		return err
	}
	_, own, err := s.load(ctx, student)
	if err != nil {
		return err
	}
	switch {
	case theirs.TeacherID == student.ID:
		return ErrOwnTeacher
	case own.TeacherID > 0:
		return ErrHasTeacher
	case teacher.Level <= student.Level:
		return ErrLevel
	case len(theirs.Students) >= studentLimits[theirs.Rank]:
		return ErrFull
	}
	return nil
}

func (s *Service) Invite(ctx context.Context, teacher, student *character.Character, fromTeacher bool) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	if teacher.ID == student.ID {
		return ErrOwnTeacher
	}
	if err := s.check(ctx, teacher, student); err != nil {
		return err
	}
	now := s.now()
	for key, pending := range s.invites {
		if now.After(pending.expires) {
			delete(s.invites, key)
		}
	}
	key := inviteKey{from: student.ID, to: teacher.ID}
	if fromTeacher {
		key = inviteKey{from: teacher.ID, to: student.ID}
	}
	s.invites[key] = invite{fromTeacher: fromTeacher, expires: now.Add(inviteLifetime)}
	return nil
}

func (s *Service) Accept(ctx context.Context, accepterID, inviterID int64, inviterIsTeacher bool) (teacher, student *character.Character, err error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	key := inviteKey{from: inviterID, to: accepterID}
	pending, ok := s.invites[key]
	if !ok || pending.fromTeacher != inviterIsTeacher || s.now().After(pending.expires) {
		return nil, nil, ErrNoInvite
	}
	delete(s.invites, key)
	teacherID, studentID := accepterID, inviterID
	if inviterIsTeacher {
		teacherID, studentID = inviterID, accepterID
	}
	if teacher, err = s.characters.FindByID(ctx, teacherID); err != nil {
		return nil, nil, err
	}
	if student, err = s.characters.FindByID(ctx, studentID); err != nil {
		return nil, nil, err
	}
	if err = s.check(ctx, teacher, student); err != nil {
		return nil, nil, err
	}
	return teacher, student, s.bind(ctx, teacher, student)
}

func (s *Service) bind(ctx context.Context, teacher, student *character.Character) error {
	version, theirs, err := s.load(ctx, teacher)
	if err != nil {
		return err
	}
	ownVersion, own, err := s.load(ctx, student)
	if err != nil {
		return err
	}
	theirs.Students[student.ID] = Student{Name: student.Name, Level: student.Level}
	if err := s.save(ctx, teacher.ID, version, theirs); err != nil {
		return err
	}
	own.TeacherID, own.TeacherName, own.Reported = teacher.ID, teacher.Name, student.Level
	if err := s.save(ctx, student.ID, ownVersion, own); err != nil {
		return errors.Join(err, s.dropStudent(ctx, teacher, student.ID))
	}
	return nil
}

func (s *Service) dropStudent(ctx context.Context, teacher *character.Character, studentID int64) error {
	version, record, err := s.load(ctx, teacher)
	if err != nil {
		return err
	}
	if _, ok := record.Students[studentID]; !ok {
		return nil
	}
	delete(record.Students, studentID)
	return s.save(ctx, teacher.ID, version, record)
}

func (s *Service) dropTeacher(ctx context.Context, student *character.Character, teacherID int64) error {
	version, record, err := s.load(ctx, student)
	if err != nil {
		return err
	}
	if record.TeacherID != teacherID {
		return nil
	}
	record.TeacherID, record.TeacherName, record.Reported = 0, "", 0
	return s.save(ctx, student.ID, version, record)
}
