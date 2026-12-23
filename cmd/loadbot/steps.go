// Brings the players online step by step and measures each step once everyone is in, together with
// the server's own counters from its metrics page.
package main

import (
	"bufio"
	"context"
	"fmt"
	"net/http"
	"strconv"
	"strings"
	"sync"
	"time"
)

const settleTime = 15 * time.Second

func runSteps(o options) error {
	ctx, stop := context.WithCancel(context.Background())
	defer stop()
	s := newStats()
	var bots sync.WaitGroup
	started := 0
	for _, wanted := range o.bots {
		for ; started < wanted; started++ {
			b := &bot{number: started + 1, o: o, stats: s}
			bots.Go(func() { b.live(ctx) })
			time.Sleep(time.Second / time.Duration(o.joining))
		}
		time.Sleep(settleTime)
		s.reset()
		before := scrape(o.metrics)
		time.Sleep(o.hold)
		s.print("play", wanted, started)
		printServer(before, scrape(o.metrics), o.hold.Seconds())
	}
	stop()
	bots.Wait()
	return nil
}

func scrape(address string) map[string]float64 {
	values := map[string]float64{}
	client := http.Client{Timeout: 10 * time.Second}
	response, err := client.Get("http://" + address + "/metrics")
	if err != nil {
		return values
	}
	defer response.Body.Close()
	lines := bufio.NewScanner(response.Body)
	for lines.Scan() {
		name, text, ok := strings.Cut(lines.Text(), " ")
		if !ok || strings.HasPrefix(name, "#") {
			continue
		}
		if value, err := strconv.ParseFloat(text, 64); err == nil {
			values[name] = value
		}
	}
	return values
}

func printServer(before, after map[string]float64, seconds float64) {
	saves := after["mcgame_save_duration_seconds_count"] - before["mcgame_save_duration_seconds_count"]
	average := 0.0
	if saves > 0 {
		average = (after["mcgame_save_duration_seconds_sum"] - before["mcgame_save_duration_seconds_sum"]) / saves * 1000
	}
	fmt.Printf("server: cpu %.2f cores, memory %.0f MB, heap %.0f MB, goroutines %.0f, saves %.0f (average %.1f ms), save failures %.0f\n",
		(after["process_cpu_seconds_total"]-before["process_cpu_seconds_total"])/seconds,
		after["process_resident_memory_bytes"]/1e6, after["go_memstats_heap_inuse_bytes"]/1e6, after["go_goroutines"],
		saves, average, after["mcgame_save_failures_total"]-before["mcgame_save_failures_total"])
	for name, value := range after {
		if strings.HasPrefix(name, "mcgame_db") {
			fmt.Printf("  %s %.0f\n", name, value)
		}
	}
}
