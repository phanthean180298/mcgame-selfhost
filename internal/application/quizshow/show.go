// Open-sourced by BaoLT

// Live quiz (activity 16): twice a day the server opens the sign-up for five minutes, then asks everybody
// the same twenty questions. A question is read for ten seconds and answered for fifteen. A right answer
// is worth one point, two with a lucky star. The hours, the lengths and the pay are set here because the
// client does not name them. The running round lives in memory and is lost when the server restarts.
package quizshow

import (
	"context"
	"math/rand/v2"
	"slices"
	"strings"
	"sync"
	"time"

	"mcgame-server/internal/domain/eventplan"

	"go.uber.org/zap"
)

const (
	Questions   = 20
	ReadTime    = 10 * time.Second
	WriteTime   = 15 * time.Second
	restTime    = 3 * time.Second
	signUpTime  = 5 * time.Minute
	toolUses    = 3
	rankRows    = 10
	RightAnswer = 1
	WrongAnswer = -1
	TooEarly    = 2
	TooLate     = 3
	Answered    = 4
	choices     = "ABCD"
	HoursText   = "Đố vui bắt đầu lúc {opens+5} {days}, ghi danh trong 5 phút trước đó"
)

type Question struct {
	ID      int
	Right   string
	Choices string
}

type Row struct {
	ID     int64
	Name   string
	Class  int
	Points int
}

type Stage interface {
	SignUp(open bool)
	Ask(ids []int64, number, questionID int)
	Rank(rows []Row, places map[int64]int)
	Finish(rows []Row)
}

type player struct {
	Row
	answer string
	double bool
	left   bool
	spy    int
	lens   int
	star   int
}

type Show struct {
	mu        sync.Mutex
	stage     Stage
	source    func() []Question
	logger    *zap.Logger
	now       func() time.Time
	start     time.Time
	questions []Question
	number    int
	ranked    bool
	players   map[int64]*player
}

func NewShow(stage Stage, source func() []Question, logger *zap.Logger) *Show {
	return &Show{stage: stage, source: source, logger: logger, now: time.Now, players: map[int64]*player{}}
}

func (s *Show) Run(ctx context.Context) {
	ticker := time.NewTicker(time.Second)
	defer ticker.Stop()
	for {
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
			s.tick()
		}
	}
}

func nextStart(now time.Time) (time.Time, bool) {
	session, opened := eventplan.Last(eventplan.Quiz, now)
	start := session.Open.Add(signUpTime)
	return start, opened && now.Before(session.Close) && now.Before(start)
}

func (s *Show) tick() {
	s.mu.Lock()
	action := s.step(s.now())
	s.mu.Unlock()
	if action != nil {
		action()
	}
}

func (s *Show) step(now time.Time) func() {
	if s.start.IsZero() {
		start, open := nextStart(now)
		if !open {
			return nil
		}
		s.start, s.questions, s.number, s.ranked = start, nil, -1, true
		s.players = map[int64]*player{}
		return func() { s.stage.SignUp(true) }
	}
	if stopped := eventplan.Of(eventplan.Quiz).StoppedAt; !stopped.IsZero() && !stopped.Before(s.start.Add(-signUpTime)) {
		if s.number < 0 {
			return s.close(nil)
		}
		return s.close(s.rows())
	}
	if now.Before(s.start) {
		return nil
	}
	if s.questions == nil {
		s.questions = pick(s.source())
	}
	if len(s.players) == 0 || len(s.questions) == 0 {
		s.logger.Info("quiz closed without a round", zap.Int("players", len(s.players)), zap.Int("questions", len(s.questions)))
		return s.close(nil)
	}
	turn := ReadTime + WriteTime + restTime
	number := int(now.Sub(s.start) / turn)
	if !s.ranked && (number > s.number || now.Sub(s.start)-time.Duration(s.number)*turn >= ReadTime+WriteTime) {
		s.ranked = true
		rows := s.rows()
		places := make(map[int64]int, len(rows))
		for i, row := range rows {
			places[row.ID] = i
		}
		return func() { s.stage.Rank(rows, places) }
	}
	if number >= len(s.questions) {
		return s.close(s.rows())
	}
	if number == s.number {
		return nil
	}
	return s.ask(number)
}

func (s *Show) ask(number int) func() {
	first := s.number < 0
	s.number, s.ranked = number, false
	ids := make([]int64, 0, len(s.players))
	for id, p := range s.players {
		p.answer, p.double = "", false
		if !p.left {
			ids = append(ids, id)
		}
	}
	questionID := s.questions[number].ID
	return func() {
		if first {
			s.stage.SignUp(false)
		}
		s.stage.Ask(ids, number, questionID)
	}
}

func (s *Show) close(rows []Row) func() {
	started := s.number >= 0
	s.start = time.Time{}
	return func() {
		if !started {
			s.stage.SignUp(false)
		}
		s.stage.Finish(rows)
	}
}

func pick(all []Question) []Question {
	picked := make([]Question, 0, Questions)
	for _, i := range rand.Perm(len(all)) {
		if len(picked) == Questions {
			break
		}
		picked = append(picked, all[i])
	}
	return picked
}

func (s *Show) rows() []Row {
	rows := make([]Row, 0, len(s.players))
	for _, p := range s.players {
		rows = append(rows, p.Row)
	}
	slices.SortFunc(rows, func(a, b Row) int {
		if a.Points != b.Points {
			return b.Points - a.Points
		}
		return int(a.ID - b.ID)
	})
	return rows
}

func Top(rows []Row) []Row { return rows[:min(rankRows, len(rows))] }

func (s *Show) SignUpOpen() bool {
	s.mu.Lock()
	defer s.mu.Unlock()
	return !s.start.IsZero() && s.now().Before(s.start)
}

func (s *Show) Join(row Row) (wait time.Duration, already, ok bool) {
	s.mu.Lock()
	defer s.mu.Unlock()
	now := s.now()
	if s.start.IsZero() || !now.Before(s.start) {
		return 0, false, false
	}
	if _, already = s.players[row.ID]; !already {
		row.Points = 0
		s.players[row.ID] = &player{Row: row}
	}
	return s.start.Sub(now), already, true
}

func (s *Show) Leave(id int64) {
	s.mu.Lock()
	defer s.mu.Unlock()
	if p := s.players[id]; p != nil {
		p.left = true
	}
}

func (s *Show) turn(id int64) (*player, Question, int) {
	p := s.players[id]
	if s.start.IsZero() || s.number < 0 || p == nil || p.left {
		return nil, Question{}, TooLate
	}
	passed := s.now().Sub(s.start) - time.Duration(s.number)*(ReadTime+WriteTime+restTime)
	switch {
	case passed < ReadTime:
		return p, s.questions[s.number], TooEarly
	case passed >= ReadTime+WriteTime:
		return p, s.questions[s.number], TooLate
	case p.answer != "":
		return p, s.questions[s.number], Answered
	}
	return p, s.questions[s.number], 0
}

func (s *Show) submit(p *player, question Question, answer string) int {
	p.answer = answer
	if answer != question.Right {
		return WrongAnswer
	}
	p.Points++
	if p.double {
		p.Points++
	}
	return RightAnswer
}

func (s *Show) Answer(id int64, answer string) int {
	s.mu.Lock()
	defer s.mu.Unlock()
	p, question, refused := s.turn(id)
	if refused != 0 {
		return refused
	}
	if len(answer) != 1 || !strings.Contains(question.Choices, answer) {
		return WrongAnswer
	}
	return s.submit(p, question, answer)
}

func (s *Show) Copy(id, other int64) (answer string, result, used int, ok bool) {
	s.mu.Lock()
	defer s.mu.Unlock()
	p, question, refused := s.turn(id)
	source := s.players[other]
	if refused != 0 || p.spy >= toolUses || source == nil || other == id || source.answer == "" {
		return "", 0, 0, false
	}
	p.spy++
	return source.answer, s.submit(p, question, source.answer), p.spy, true
}

func (s *Show) canUse(id int64) (*player, Question, bool) {
	p, question, refused := s.turn(id)
	return p, question, refused == 0 || refused == TooEarly
}

func (s *Show) RemoveWrong(id int64) (wrong string, used int, ok bool) {
	s.mu.Lock()
	defer s.mu.Unlock()
	p, question, ok := s.canUse(id)
	if !ok || p.lens >= toolUses {
		return "", 0, false
	}
	others := strings.ReplaceAll(question.Choices, question.Right, "")
	if len(others) == 0 {
		return "", 0, false
	}
	p.lens++
	return string(others[rand.IntN(len(others))]), p.lens, true
}

func (s *Show) Double(id int64) (used int, ok bool) {
	s.mu.Lock()
	defer s.mu.Unlock()
	p, _, ok := s.canUse(id)
	if !ok || p.star >= toolUses || p.double {
		return 0, false
	}
	p.star++
	p.double = true
	return p.star, true
}

func ChoicesOf(texts ...string) string {
	var present strings.Builder
	for i, text := range texts {
		if text != "" && i < len(choices) {
			present.WriteByte(choices[i])
		}
	}
	return present.String()
}
