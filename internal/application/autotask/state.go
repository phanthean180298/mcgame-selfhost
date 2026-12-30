// The sweep queue of one character. One dungeon runs at a time; the next starts when it ends, also while offline.
package autotask

import (
	"maps"
	"slices"
	"strconv"
	"time"
)

type running struct {
	ID    int   `json:"id"`
	Start int64 `json:"st"`
}

type queueState struct {
	Day    string       `json:"day"`
	Used   int          `json:"used"`
	Run    *running     `json:"run,omitempty"`
	Queue  []int        `json:"queue,omitempty"`
	Finish map[int]int  `json:"finish,omitempty"`
	Runs   map[int]int  `json:"runs,omitempty"`
	Walks  map[int]walk `json:"walks,omitempty"`
}

func (q queueState) at(now time.Time) queueState {
	next := queueState{Day: now.Format(time.DateOnly), Run: q.Run, Queue: slices.Clone(q.Queue), Finish: maps.Clone(q.Finish), Walks: maps.Clone(q.Walks)}
	if q.Day == next.Day {
		next.Used, next.Runs = q.Used, maps.Clone(q.Runs)
	}
	if next.Runs == nil {
		next.Runs = map[int]int{}
	}
	if next.Walks == nil {
		next.Walks = map[int]walk{}
	}
	if next.Finish == nil {
		next.Finish = map[int]int{}
	}
	for next.Run != nil {
		d := dungeons[next.Run.ID]
		end := next.Run.Start + d.length().Milliseconds()
		if now.UnixMilli() < end {
			break
		}
		next.Finish[next.Run.ID] = d.battles
		next.startNext(end)
	}
	return next
}

func (q *queueState) startNext(start int64) {
	q.Run = nil
	if len(q.Queue) > 0 {
		q.Run = &running{ID: q.Queue[0], Start: start}
		q.Queue = q.Queue[1:]
	}
}

func (q queueState) holds(id int) bool {
	return (q.Run != nil && q.Run.ID == id) || slices.Contains(q.Queue, id) || q.Finish[id] > 0
}

func (q *queueState) remove(id int, now time.Time) (elapsed time.Duration, found bool) {
	if q.Run != nil && q.Run.ID == id {
		elapsed = time.Duration(now.UnixMilli()-q.Run.Start) * time.Millisecond
		q.startNext(now.UnixMilli())
		return elapsed, true
	}
	index := slices.Index(q.Queue, id)
	if index < 0 {
		return 0, false
	}
	q.Queue = slices.Delete(q.Queue, index, index+1)
	return 0, true
}

func (q queueState) payload(level int, now time.Time) map[string]interface{} {
	data := map[string]interface{}{}
	if q.Run != nil {
		data["data"] = map[string]interface{}{"id": q.Run.ID, "st": float64(q.Run.Start)}
	}
	queue, finish := map[string]interface{}{}, map[string]interface{}{}
	for _, id := range q.Queue {
		queue[strconv.Itoa(id)] = 1
	}
	for id, battles := range q.Finish {
		finish[strconv.Itoa(id)] = battles
	}
	data["queue"], data["finish"] = queue, finish
	runs := make(map[string]interface{}, len(q.Runs))
	for group, count := range q.Runs {
		runs[strconv.Itoa(group)] = count
	}
	return map[string]interface{}{"runs": runs, "runsMax": sweepsPerDay, "todayNum": freeSweeps(level), "useNum": min(q.Used, freeSweeps(level)), "ct": float64(now.UnixMilli()), "data": data}
}
