// How even the calls of one player are. A hand never clicks at one pace for long; a clicker or a
// script does. Only a few running numbers are kept for each connection, never the calls themselves:
// for up to four methods the last time, the usual pause and how many pauses were close to it.
// Calls whose pace is set by the client itself (walking, asking for the time, a fight waiting for its
// animation, cooking all dishes, harvesting all plots, reading the quests after each fight) say nothing about the hand and are left out.
package watch

import "time"

const (
	trackedMethods = 4
	closeToPace    = 0.05
	closeEnough    = 20 * time.Millisecond
	otherPace      = 0.3
	paceLostAfter  = 3
	adaptation     = 0.2
	shortestPause  = 150 * time.Millisecond
	longestPause   = time.Minute
	fewestPauses   = 40
	steadyFrom     = 0.85
)

var pacedByClient = map[string]bool{
	"checkNetDelay": true, "cbom": true, "udcr": true, "udcp": true, "setNpcState": true, "gdc": true,
	"battleUpdateCmd": true, "pkAction": true, "pkReady": true, "getTodayOnlineTime": true,
	"getRepeatSysMsg": true, "getHeadline": true, "getLineInfo": true, "fixFlyState": true,
	"getCharDiaryData": true, "getLoopQuestStartTime": true, "taskSweepLeftTimeCheck": true,
	"newCook": true, "newMedicine": true, "harvestMine": true, "getPetArenaData": true, "getPetArenaDataWild": true,
	"initQuestManager": true, "autoCatch": true,
}

type beat struct {
	method string
	last   time.Time
	pause  time.Duration
	pauses int
	steady int
	astray int
}

type Rhythm struct {
	beats [trackedMethods]beat
	calls int
}

type Window struct {
	Calls  int
	Method string
	Pauses int
	Pause  time.Duration
	Steady float64
}

func (w Window) IsSteady() bool { return w.Pauses >= fewestPauses && w.Steady >= steadyFrom }

func (r *Rhythm) Note(method string, now time.Time) {
	if pacedByClient[method] {
		return
	}
	r.calls++
	r.beatOf(method).note(now)
}

func (r *Rhythm) beatOf(method string) *beat {
	quietest := &r.beats[0]
	for i := range r.beats {
		one := &r.beats[i]
		if one.method == method {
			return one
		}
		if one.pauses < quietest.pauses || one.pauses == quietest.pauses && one.last.Before(quietest.last) {
			quietest = one
		}
	}
	*quietest = beat{method: method}
	return quietest
}

func (b *beat) note(now time.Time) {
	pause := now.Sub(b.last)
	if b.last.IsZero() || pause > longestPause {
		b.last = now
		return
	}
	if pause < shortestPause {
		return
	}
	b.last = now
	b.pauses++
	if b.pause == 0 {
		b.pause = pause
		return
	}
	off := (pause - b.pause).Abs()
	if off <= closeEnough || float64(off) <= closeToPace*float64(b.pause) {
		b.steady++
	}
	if float64(off) > otherPace*float64(b.pause) {
		if b.astray++; b.astray >= paceLostAfter {
			b.pause, b.astray = pause, 0
		}
		return
	}
	b.astray = 0
	b.pause += time.Duration(adaptation * float64(pause-b.pause))
}

// Take gives the numbers since the last call and starts counting anew, keeping the pace it learnt.
func (r *Rhythm) Take() Window {
	window := Window{Calls: r.calls}
	r.calls = 0
	for i := range r.beats {
		one := &r.beats[i]
		if one.pauses > window.Pauses {
			window.Method, window.Pauses, window.Pause = one.method, one.pauses, one.pause
			window.Steady = float64(one.steady) / float64(one.pauses)
		}
		one.pauses, one.steady = 0, 0
	}
	return window
}
