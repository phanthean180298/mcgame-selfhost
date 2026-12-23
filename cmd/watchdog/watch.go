// What is broken right now, and when to talk about it. A problem is announced after two checks in
// a row, so a restart of a few seconds stays silent; its end is announced once.
package main

import (
	"context"
	"encoding/json"
	"net/http"
	"os"
	"slices"
	"time"
)

const (
	checkTimeout   = 5 * time.Second
	checksToReport = 2
	oldestBackup   = 10 * time.Minute
	serverDown     = "game server"
	staleBackup    = "backup"
)

type watch struct {
	healthURL   string
	backupStamp string
	client      *http.Client
}

func newWatch(healthURL, backupStamp string) *watch {
	return &watch{healthURL: healthURL, backupStamp: backupStamp, client: &http.Client{Timeout: checkTimeout}}
}

func (w *watch) problems(ctx context.Context) []string {
	problems := w.serverProblems(ctx)
	if w.backupStamp != "" {
		if info, err := os.Stat(w.backupStamp); err != nil || time.Since(info.ModTime()) > oldestBackup {
			problems = append(problems, staleBackup)
		}
	}
	return problems
}

func (w *watch) serverProblems(ctx context.Context) []string {
	request, err := http.NewRequestWithContext(ctx, http.MethodGet, w.healthURL, nil)
	if err != nil {
		return []string{serverDown}
	}
	response, err := w.client.Do(request)
	if err != nil {
		return []string{serverDown}
	}
	defer response.Body.Close()
	var report struct {
		Checks map[string]bool `json:"checks"`
	}
	if err := json.NewDecoder(response.Body).Decode(&report); err != nil {
		return []string{serverDown}
	}
	var problems []string
	for name, fine := range report.Checks {
		if !fine {
			problems = append(problems, name)
		}
	}
	slices.Sort(problems)
	return problems
}

type alerts struct {
	seen    map[string]int
	pending []string
}

func newAlerts() *alerts { return &alerts{seen: map[string]int{}} }

func (a *alerts) update(problems []string) []string {
	messages := a.pending
	a.pending = nil
	for _, problem := range problems {
		a.seen[problem]++
		if a.seen[problem] == checksToReport {
			messages = append(messages, "[mcgame] LỖI: "+problem)
		}
	}
	for problem, count := range a.seen {
		if slices.Contains(problems, problem) {
			continue
		}
		if count >= checksToReport {
			messages = append(messages, "[mcgame] Đã chạy lại: "+problem)
		}
		delete(a.seen, problem)
	}
	return messages
}

func (a *alerts) retry(message string) { a.pending = append(a.pending, message) }
