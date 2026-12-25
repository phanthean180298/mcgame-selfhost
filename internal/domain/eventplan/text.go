// The hours of an event in the messages to players: {open}, {close}, {days}, {opens}, {+30} for a time after the
// opening and {opens+5} for that time in every session. A message that names the days says that the event is paused while it is stopped.
package eventplan

import (
	"fmt"
	"regexp"
	"slices"
	"strconv"
	"strings"
	"time"
)

const pausedText = "Sự kiện này đang tạm dừng"

var laterMark = regexp.MustCompile(`\{(opens)?\+(\d+)\}`)

var dayNames = [daysPerWeek]string{"chủ nhật", "thứ 2", "thứ 3", "thứ 4", "thứ 5", "thứ 6", "thứ 7"}

func clockText(minute int) string { return fmt.Sprintf("%02d:%02d", minute/60%24, minute%60) }

func joined(parts []string) string {
	if len(parts) < 2 {
		return strings.Join(parts, "")
	}
	return strings.Join(parts[:len(parts)-1], ", ") + " và " + parts[len(parts)-1]
}

func (p Plan) daysText() string {
	if len(p.Days) >= daysPerWeek {
		return "mỗi ngày"
	}
	days := slices.Clone(p.Days)
	slices.SortFunc(days, func(a, b time.Weekday) int {
		return (int(a)+daysPerWeek-1)%daysPerWeek - (int(b)+daysPerWeek-1)%daysPerWeek
	})
	names := make([]string, len(days))
	for i, day := range days {
		names[i] = dayNames[day]
	}
	text := joined(names)
	if p.EveryWeeks > 1 {
		return text + fmt.Sprintf(", %d tuần một lần", p.EveryWeeks)
	}
	return text
}

func (p Plan) opensText(later int) string {
	opens := make([]string, len(p.Opens))
	for i, open := range p.Opens {
		opens[i] = clockText(open + later)
	}
	return joined(opens)
}

func Fill(code, text string) string {
	if !strings.Contains(text, "{") {
		return text
	}
	plan := Of(code)
	if len(plan.Opens) == 0 || (plan.Stopped() && strings.Contains(text, "{days}")) {
		return pausedText
	}
	text = laterMark.ReplaceAllStringFunc(text, func(mark string) string {
		found := laterMark.FindStringSubmatch(mark)
		minutes, _ := strconv.Atoi(found[2])
		if found[1] != "" {
			return plan.opensText(minutes)
		}
		return clockText(plan.Opens[0] + minutes)
	})
	return strings.NewReplacer(
		"{open}", clockText(plan.Opens[0]), "{opens}", plan.opensText(0), "{close}", clockText(plan.Opens[0]+plan.Length), "{days}", plan.daysText(),
	).Replace(text)
}
