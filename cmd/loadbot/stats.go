// Counts what the bots see and prints one step as a short table. Times are from sending a request
// to its reply, measured by the bot, so they include the network and the gateway.
package main

import (
	"fmt"
	"slices"
	"sync"
	"time"
)

type stats struct {
	mu       sync.Mutex
	since    time.Time
	times    map[string][]time.Duration
	refusals map[string]int
	failures map[string]int
	players  int
	drops    int
	battles  int
	messages int
	bytes    int
}

func newStats() *stats {
	s := &stats{}
	s.reset()
	return s
}

func (s *stats) reset() {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.since = time.Now()
	s.times, s.refusals, s.failures = map[string][]time.Duration{}, map[string]int{}, map[string]int{}
	s.drops, s.battles, s.messages, s.bytes = 0, 0, 0, 0
}

func (s *stats) answered(op string, took time.Duration, code string) {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.times[op] = append(s.times[op], took)
	if code != "" {
		s.refusals[op+" "+code]++
	}
}

func (s *stats) failed(what string) {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.failures[what]++
}

func (s *stats) received(size int) {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.messages++
	s.bytes += size
}

func (s *stats) online(change int) {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.players += change
}

func (s *stats) dropped() {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.drops++
}

func (s *stats) fought() {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.battles++
}

func percentile(sorted []time.Duration, share float64) time.Duration {
	if len(sorted) == 0 {
		return 0
	}
	return sorted[min(int(float64(len(sorted))*share), len(sorted)-1)].Round(100 * time.Microsecond)
}

func (s *stats) print(title string, wanted, joined int) {
	s.mu.Lock()
	defer s.mu.Unlock()
	seconds := time.Since(s.since).Seconds()
	var all []time.Duration
	ops := make([]string, 0, len(s.times))
	for op, took := range s.times {
		ops = append(ops, op)
		slices.Sort(took)
		all = append(all, took...)
	}
	slices.Sort(all)
	slices.Sort(ops)
	fmt.Printf("== %s: wanted %d, online %d, %.0f s, %.0f requests/s, %.0f messages/s, %.1f MB/s, battles %d, dropped %d\n",
		title, wanted, s.players, seconds, float64(len(all))/seconds, float64(s.messages)/seconds, float64(s.bytes)/seconds/1e6, s.battles, s.drops)
	fmt.Printf("%-18s %8s %10s %10s %10s %10s\n", "", "count", "p50", "p95", "p99", "max")
	line := func(name string, took []time.Duration) {
		fmt.Printf("%-18s %8d %10s %10s %10s %10s\n", name, len(took), percentile(took, .5), percentile(took, .95), percentile(took, .99), percentile(took, 1))
	}
	line("all", all)
	for _, op := range ops {
		line(op, s.times[op])
	}
	if len(s.refusals) > 0 {
		fmt.Println("refused:", s.refusals)
	}
	if len(s.failures) > 0 {
		fmt.Println("failed:", s.failures)
	}
}
