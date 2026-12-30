// Open-sourced by BaoLT

// Training course (activity 80). A course lasts one calendar month. Daily and weekly goals are read from
// the daily activity book and pay course exp, 500 for a level, 70 levels. The paid course opens the second
// row of awards. Everything is marked as taken before the caller gives it.
package training

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"slices"
	"strconv"
	"time"

	appactivity "mcgame-server/internal/application/activity"
	"mcgame-server/internal/domain/activity"
)

const (
	Levels       = 70
	LevelExp     = 500
	LevelGold    = 300
	AdvancedGold = 680
	dailyExp     = 120
	specialExp   = 150
	weeklyExp    = 280
	stateKey     = "training_course"
	courseFormat = "2006-01"
	dayFormat    = "2006-01-02"
	goalDone     = "true"
	goalTaken    = "exped"
	pointsGoal   = 6
)

var (
	ErrClosed   = errors.New("daily goals not opened")
	ErrGoal     = errors.New("course goal not finished or already taken")
	ErrOwned    = errors.New("paid course already open")
	ErrLocked   = errors.New("paid course not open")
	ErrTop      = errors.New("course level at its top")
	ErrNothing  = errors.New("no course award left")
	ErrBagFull  = errors.New("no room for the course award")
	ErrRetry    = errors.New("course changed at the same time")
	dailyGoals  = map[int]int{1: 3, 2: 3, 4: 3, 6: 1, 7: 1, 8: 1, 26: 1, 27: 1, 37: 3, 40: 1}
	dailyOrder  = []int{1, 2, 4, 6, 7, 8, 26, 27, 37, 40}
	weeklyGoals = map[int]int{1: 5, 2: 30, 3: 30, 4: 30, 5: 50, pointsGoal: 1000}
	weeklyTasks = map[int][]int{
		1: {21, 22, 23, 24, 25, 35, 41},
		2: {appactivity.DiaryOrderQuest},
		3: {appactivity.DiaryDivineQuest},
		4: {appactivity.DiaryDemonQuest},
		5: {appactivity.DiaryPetQuest},
	}
)

type Diary interface {
	Today(ctx context.Context, charID int64) (map[string]int, error)
	Week(ctx context.Context, charID int64) (appactivity.DiaryWeek, error)
}

type State struct {
	Course    string `json:"course"`
	Exp       int    `json:"exp"`
	Advanced  bool   `json:"advanced"`
	Free      int    `json:"free"`
	Paid      int    `json:"paid"`
	Day       string `json:"day"`
	Opened    bool   `json:"opened"`
	DayTaken  []int  `json:"day_taken"`
	Week      string `json:"week"`
	WeekTaken []int  `json:"week_taken"`
}

func (s State) Level() int { return min(Levels, s.Exp/LevelExp) }

type View struct {
	State   State
	Start   time.Time
	End     time.Time
	Days    int
	Special int
	Daily   map[string]string
	Weekly  map[string]string
}

type Service struct {
	states activity.States
	diary  Diary
	now    func() time.Time
}

func NewService(states activity.States, diary Diary) *Service {
	return &Service{states: states, diary: diary, now: time.Now}
}

func (s *Service) change(ctx context.Context, charID int64, edit func(*State) error) (State, error) {
	state := State{}
	version, raw, err := s.states.Get(ctx, charID, stateKey)
	if err != nil {
		return state, fmt.Errorf("load the course: %w", err)
	}
	if len(raw) > 0 {
		if err := json.Unmarshal(raw, &state); err != nil {
			return state, fmt.Errorf("read the course: %w", err)
		}
	}
	state = state.renewed(s.now())
	if edit == nil {
		return state, nil
	}
	if err := edit(&state); err != nil {
		return state, err
	}
	text, err := json.Marshal(state)
	if err != nil {
		return state, fmt.Errorf("write the course: %w", err)
	}
	saved, err := s.states.Save(ctx, charID, stateKey, version, text)
	if err != nil {
		return state, fmt.Errorf("save the course: %w", err)
	}
	if !saved {
		return state, ErrRetry
	}
	return state, nil
}

func (s State) renewed(now time.Time) State {
	if course := now.Format(courseFormat); s.Course != course {
		s = State{Course: course, Week: s.Week, WeekTaken: s.WeekTaken, Day: s.Day, DayTaken: s.DayTaken, Opened: s.Opened}
	}
	if day := now.Format(dayFormat); s.Day != day {
		s.Day, s.Opened, s.DayTaken = day, false, nil
	}
	if week := appactivity.DiaryWeekStart(now).Format(dayFormat); s.Week != week {
		s.Week, s.WeekTaken = week, nil
	}
	return s
}

func (s *Service) special(charID int64) int {
	return dailyOrder[(int64(s.now().YearDay())+charID)%int64(len(dailyOrder))]
}

func (s *Service) dailyCounts(ctx context.Context, charID int64) (map[int]int, error) {
	counts, err := s.diary.Today(ctx, charID)
	if err != nil {
		return nil, fmt.Errorf("read the daily goals: %w", err)
	}
	done := make(map[int]int, len(dailyGoals))
	for goal := range dailyGoals {
		done[goal] = counts[strconv.Itoa(goal)]
	}
	return done, nil
}

func (s *Service) weeklyCounts(ctx context.Context, charID int64) (map[int]int, error) {
	week, err := s.diary.Week(ctx, charID)
	if err != nil {
		return nil, fmt.Errorf("read the weekly goals: %w", err)
	}
	done := map[int]int{pointsGoal: week.Points}
	for goal, tasks := range weeklyTasks {
		for _, task := range tasks {
			done[goal] += week.Counts[strconv.Itoa(task)]
		}
	}
	return done, nil
}

func goalTexts(goals, done map[int]int, taken []int) map[string]string {
	texts := make(map[string]string, len(goals))
	for goal, target := range goals {
		text := fmt.Sprintf("%d/%d", done[goal], target)
		if done[goal] >= target {
			text = goalDone
		}
		if slices.Contains(taken, goal) {
			text = goalTaken
		}
		texts[strconv.Itoa(goal)] = text
	}
	return texts
}

func (s *Service) View(ctx context.Context, charID int64) (View, error) {
	state, err := s.change(ctx, charID, nil)
	if err != nil {
		return View{}, err
	}
	now := s.now()
	start := time.Date(now.Year(), now.Month(), 1, 0, 0, 0, 0, now.Location())
	end := start.AddDate(0, 1, -1)
	view := View{State: state, Start: start, End: end, Days: end.Day() - now.Day() + 1, Special: s.special(charID)}
	if state.Opened {
		done, err := s.dailyCounts(ctx, charID)
		if err != nil {
			return view, err
		}
		view.Daily = goalTexts(dailyGoals, done, state.DayTaken)
	}
	done, err := s.weeklyCounts(ctx, charID)
	if err != nil {
		return view, err
	}
	view.Weekly = goalTexts(weeklyGoals, done, state.WeekTaken)
	return view, nil
}

func (s *Service) Open(ctx context.Context, charID int64) error {
	_, err := s.change(ctx, charID, func(state *State) error {
		state.Opened = true
		return nil
	})
	return err
}

func (s *Service) TakeDaily(ctx context.Context, charID int64, goal int) error {
	done, err := s.dailyCounts(ctx, charID)
	if err != nil {
		return err
	}
	_, err = s.change(ctx, charID, func(state *State) error {
		if !state.Opened {
			return ErrClosed
		}
		if target := dailyGoals[goal]; target == 0 || done[goal] < target || slices.Contains(state.DayTaken, goal) {
			return ErrGoal
		}
		state.DayTaken = append(state.DayTaken, goal)
		if goal == s.special(charID) {
			state.Exp += specialExp
		} else {
			state.Exp += dailyExp
		}
		return nil
	})
	return err
}

func (s *Service) TakeWeekly(ctx context.Context, charID int64, goal int) error {
	done, err := s.weeklyCounts(ctx, charID)
	if err != nil {
		return err
	}
	_, err = s.change(ctx, charID, func(state *State) error {
		if target := weeklyGoals[goal]; target == 0 || done[goal] < target || slices.Contains(state.WeekTaken, goal) {
			return ErrGoal
		}
		state.WeekTaken = append(state.WeekTaken, goal)
		state.Exp += weeklyExp
		return nil
	})
	return err
}

func (s *Service) Upgrade(ctx context.Context, charID int64) error {
	_, err := s.change(ctx, charID, func(state *State) error {
		if state.Advanced {
			return ErrOwned
		}
		state.Advanced = true
		return nil
	})
	return err
}

func (s *Service) BuyLevels(ctx context.Context, charID int64, levels int) error {
	_, err := s.change(ctx, charID, func(state *State) error {
		if !state.Advanced {
			return ErrLocked
		}
		if levels < 1 || state.Level()+levels > Levels {
			return ErrTop
		}
		state.Exp += levels * LevelExp
		return nil
	})
	return err
}

func (s *Service) TakeAwards(ctx context.Context, charID int64, paid bool, room int) ([]Award, error) {
	var awards []Award
	_, err := s.change(ctx, charID, func(state *State) error {
		row, taken := awardsOf(freeAwards), &state.Free
		if paid {
			row, taken = awardsOf(paidAwards), &state.Paid
			if !state.Advanced {
				return ErrLocked
			}
		}
		if *taken >= state.Level() {
			return ErrNothing
		}
		var next int
		awards, next = gather(row, *taken, state.Level(), room)
		if len(awards) == 0 {
			return ErrBagFull
		}
		*taken = next
		return nil
	})
	return awards, err
}

func gather(row []Award, from, to, room int) ([]Award, int) {
	var awards []Award
	for level := from; level < to; level++ {
		same := slices.IndexFunc(awards, func(award Award) bool { return award.Item == row[level].Item })
		switch {
		case same >= 0:
			awards[same].Count += row[level].Count
		case len(awards) >= room:
			return awards, level
		default:
			awards = append(awards, row[level])
		}
	}
	return awards, to
}
