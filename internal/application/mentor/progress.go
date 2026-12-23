// What happens inside a bond: leaving it, reporting new levels, and raising the teacher's rank.
// The student's reported level is saved before the teacher gains points, so a level never counts twice.
package mentor

import (
	"context"

	"mcgame-server/internal/domain/character"
	"mcgame-server/internal/gamedata/predef"
)

func (s *Service) LeaveTeacher(ctx context.Context, student *character.Character) (Record, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	_, record, err := s.load(ctx, student)
	if err != nil {
		return record, err
	}
	if record.TeacherID <= 0 {
		return record, ErrNoTeacher
	}
	if err := s.dropTeacher(ctx, student, record.TeacherID); err != nil {
		return record, err
	}
	teacher, err := s.characters.FindByID(ctx, record.TeacherID)
	if err != nil || teacher == nil {
		return record, nil
	}
	return record, s.dropStudent(ctx, teacher, student.ID)
}

func (s *Service) DismissStudent(ctx context.Context, teacher *character.Character, studentID int64) (Student, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	_, record, err := s.load(ctx, teacher)
	if err != nil {
		return Student{}, err
	}
	student, ok := record.Students[studentID]
	if !ok {
		return student, ErrNoTeacher
	}
	if err := s.dropStudent(ctx, teacher, studentID); err != nil {
		return student, err
	}
	char, err := s.characters.FindByID(ctx, studentID)
	if err != nil || char == nil {
		return student, nil
	}
	return student, s.dropTeacher(ctx, char, teacher.ID)
}

func pointsBetween(from, to int) int64 {
	total := int64(0)
	for level := from + 1; level <= to && level < len(predef.BasicGetExp); level++ {
		total += predef.BasicGetExp[level]
	}
	return total
}

func (s *Service) Report(ctx context.Context, student *character.Character) (own Record, theirs Record, err error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	version, own, err := s.load(ctx, student)
	if err != nil {
		return own, theirs, err
	}
	if own.TeacherID <= 0 {
		return own, theirs, ErrNoTeacher
	}
	if student.Level <= own.Reported {
		return own, theirs, ErrNothingToTell
	}
	teacher, err := s.characters.FindByID(ctx, own.TeacherID)
	if err != nil || teacher == nil {
		return own, theirs, ErrNoTeacher
	}
	teacherVersion, theirs, err := s.load(ctx, teacher)
	if err != nil {
		return own, theirs, err
	}
	entry, ok := theirs.Students[student.ID]
	if !ok {
		return own, theirs, ErrNoTeacher
	}
	points := pointsBetween(own.Reported, student.Level)
	own.Reported = student.Level
	if err := s.save(ctx, student.ID, version, own); err != nil {
		return own, theirs, err
	}
	entry.Name, entry.Level, entry.Points = student.Name, student.Level, entry.Points+points
	theirs.Students[student.ID] = entry
	theirs.Points += points
	return own, theirs, s.save(ctx, teacher.ID, teacherVersion, theirs)
}

func (s *Service) RaiseRank(ctx context.Context, teacher *character.Character) (Record, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	version, record, err := s.load(ctx, teacher)
	if err != nil {
		return record, err
	}
	if record.Rank < 1 || record.Rank >= len(rankPoints) || record.Points < rankPoints[record.Rank] {
		return record, ErrNotEnoughPoints
	}
	record.Rank++
	return record, s.save(ctx, teacher.ID, version, record)
}
