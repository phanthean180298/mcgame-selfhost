package eventplan_test

import (
	"testing"
	"time"

	"mcgame-server/internal/application/demonhall"
	"mcgame-server/internal/application/dongxuan"
	"mcgame-server/internal/application/gemplaza"
	"mcgame-server/internal/application/mirage"
	"mcgame-server/internal/application/outbreak"
	"mcgame-server/internal/application/treasurearena"
	"mcgame-server/internal/application/tripletown"
	"mcgame-server/internal/application/tula"
	"mcgame-server/internal/application/worldboss"
	"mcgame-server/internal/domain/eventplan"
)

func on(now time.Time, days ...time.Weekday) bool {
	for _, day := range days {
		if now.Weekday() == day {
			return true
		}
	}
	return len(days) == 0
}

func steps(minute int, marks ...int) int {
	phase := 0
	for _, mark := range marks {
		if minute >= mark {
			phase++
		}
	}
	return phase
}

func boolean(yes bool) int {
	if yes {
		return 1
	}
	return 0
}

func fortnight(now time.Time, first int) bool {
	start := time.Date(2026, 12, first, 0, 0, 0, 0, eventplan.Zone)
	date := time.Date(now.Year(), now.Month(), now.Day(), 0, 0, 0, 0, eventplan.Zone)
	return date.Sub(start)%(14*24*time.Hour) == 0
}

var events = map[string]struct {
	now    func(time.Time) int
	before func(now time.Time, minute int) int
}{
	eventplan.Tula: {func(t time.Time) int { return int(tula.PhaseAt(t)) }, func(t time.Time, m int) int {
		return boolean(on(t, time.Saturday)) * steps(m, 930, 960, 1080)
	}},
	eventplan.Mirage: {func(t time.Time) int { return int(mirage.PhaseAt(t)) }, func(t time.Time, m int) int {
		return boolean(on(t, time.Sunday) && fortnight(t, 20)) * steps(m, 840, 870, 930)
	}},
	eventplan.GemPlaza: {func(t time.Time) int { return int(gemplaza.PhaseAt(t)) }, func(t time.Time, m int) int {
		return boolean(on(t, time.Sunday) && fortnight(t, 27)) * steps(m, 840, 860, 870, 930)
	}},
	eventplan.TripleTown: {func(t time.Time) int { return int(tripletown.PhaseAt(t)) }, func(t time.Time, m int) int {
		return boolean(on(t, time.Saturday)) * steps(m, 750, 780, 840)
	}},
	eventplan.DemonHall: {func(t time.Time) int { return int(demonhall.PhaseAt(t)) }, func(_ time.Time, m int) int {
		return boolean(m < 840) * steps(m, 780, 785, 787)
	}},
	eventplan.Arena: {func(t time.Time) int { return int(dongxuan.PhaseAt(t)) }, func(t time.Time, m int) int {
		return boolean(on(t, time.Sunday) && m < 1200) * steps(m, 1130, 1140)
	}},
	eventplan.WorldBoss: {func(t time.Time) int { return boolean(worldboss.OpenAt(t)) }, func(t time.Time, m int) int {
		return boolean(on(t, time.Monday, time.Wednesday, time.Friday) && m >= 870 && m < 900)
	}},
	eventplan.Pirates: {func(t time.Time) int { return boolean(outbreak.OpenAt(t)) }, func(t time.Time, m int) int {
		return boolean(t.Weekday() <= time.Thursday && m/60 == 19)
	}},
	eventplan.Spirits: {func(t time.Time) int { return boolean(outbreak.SpiritsAt(t)) }, func(t time.Time, m int) int {
		return boolean(on(t, time.Saturday) && m/60 == 19)
	}},
	eventplan.Mushrooms: {func(t time.Time) int { return boolean(eventplan.Running(eventplan.Mushrooms, t)) }, func(t time.Time, m int) int {
		return boolean(on(t, time.Sunday, time.Tuesday, time.Thursday, time.Saturday) && m >= 900 && m < 930)
	}},
	eventplan.GuildRaid: {func(t time.Time) int { return boolean(eventplan.Running(eventplan.GuildRaid, t)) }, func(_ time.Time, m int) int {
		return boolean(m >= 720 && m < 1260 && (m/60)%2 == 0)
	}},
	eventplan.SecretPassage: {func(t time.Time) int { return boolean(eventplan.Running(eventplan.SecretPassage, t)) }, func(_ time.Time, m int) int {
		return boolean(m/60 == 21)
	}},
	eventplan.TreasureArena: {func(t time.Time) int { return int(treasurearena.PhaseAt(t)) }, func(t time.Time, m int) int {
		return boolean(on(t, time.Saturday) && m < 1210) * steps(m, 1140, 1155, 1200)
	}},
	eventplan.Quiz: {func(t time.Time) int { return boolean(eventplan.Running(eventplan.Quiz, t)) }, func(_ time.Time, m int) int {
		return boolean(m >= 745 && m < 760 || m >= 1195 && m < 1210)
	}},
}

func TestDefaults_KeepTheHoursThatWereInTheCode(t *testing.T) {
	if len(events) != len(eventplan.Defaults()) {
		t.Fatal("an event is not compared")
	}
	start := time.Date(2026, 12, 14, 0, 0, 0, 0, eventplan.Zone)
	for code, event := range events {
		for now := start; now.Before(start.AddDate(0, 0, 35)); now = now.Add(time.Minute) {
			if got, want := event.now(now), event.before(now, now.Hour()*60+now.Minute()); got != want {
				t.Fatalf("%s at %s: phase %d, before %d", code, now, got, want)
			}
		}
	}
}

func TestStopped_EveryEventEndsAtOnceAndStaysClosed(t *testing.T) {
	t.Cleanup(eventplan.Reset)
	for code, plan := range eventplan.Defaults() {
		eventplan.Reset()
		open := time.Date(2026, 12, 14, 0, 0, 0, 0, eventplan.Zone)
		for !eventplan.Running(code, open) {
			open = open.Add(time.Minute)
		}
		stop := open.Add(time.Duration(plan.Length-3) * time.Minute)
		plan.StoppedAt = stop
		eventplan.Set(map[string]eventplan.Plan{code: plan})
		if !eventplan.Running(code, stop.Add(-time.Second)) || eventplan.Running(code, stop) {
			t.Errorf("%s does not stop on time", code)
		}
		for later := stop.AddDate(0, 0, 1).Truncate(time.Hour); later.Before(stop.AddDate(0, 0, 29)); later = later.Add(5 * time.Minute) {
			if _, opened := eventplan.Last(code, later); opened && later.In(eventplan.Zone).YearDay() != stop.In(eventplan.Zone).YearDay() {
				t.Fatalf("%s opened again at %s", code, later)
			}
		}
		plan.StoppedAt, plan.LiveFrom = time.Time{}, stop.Add(time.Minute)
		eventplan.Set(map[string]eventplan.Plan{code: plan})
		if eventplan.Running(code, stop.Add(2*time.Minute)) {
			t.Errorf("%s switched on in the middle of its hour must wait", code)
		}
	}
}

func TestDates_LimitThePlan(t *testing.T) {
	first := time.Date(2026, 12, 26, 0, 0, 0, 0, eventplan.Zone)
	plan := eventplan.Plan{Days: []time.Weekday{time.Saturday}, Opens: []int{600}, Length: 60, From: first, Until: first.AddDate(0, 0, 7)}
	for days, want := range map[int]bool{-7: false, 0: true, 7: true, 14: false} {
		if _, opened := plan.Last(first.AddDate(0, 0, days).Add(11 * time.Hour)); opened != want {
			t.Errorf("%d days later: %v", days, opened)
		}
	}
}

func TestFill(t *testing.T) {
	t.Cleanup(eventplan.Reset)
	for _, tc := range []struct{ code, text, want string }{
		{eventplan.Tula, "Chiến trường mở lúc {open} đến {close} {days}", "Chiến trường mở lúc 15:30 đến 18:00 thứ 7"},
		{eventplan.Mirage, "{open} {days}, {+30}", "14:00 chủ nhật, 2 tuần một lần, 14:30"},
		{eventplan.WorldBoss, "{days}, {open}-{close}", "thứ 2, thứ 4 và thứ 6, 14:30-15:00"},
		{eventplan.Quiz, "{opens+5} {days}", "12:30 và 20:00 mỗi ngày"},
		{"", "không có giờ", "không có giờ"},
	} {
		if got := eventplan.Fill(tc.code, tc.text); got != tc.want {
			t.Errorf("got %q, want %q", got, tc.want)
		}
	}
	plan := eventplan.Of(eventplan.Tula)
	plan.StoppedAt = time.Now()
	eventplan.Set(map[string]eventplan.Plan{eventplan.Tula: plan})
	if got := eventplan.Fill(eventplan.Tula, "mở {open} {days}"); got != "Sự kiện này đang tạm dừng" {
		t.Error(got)
	}
}
