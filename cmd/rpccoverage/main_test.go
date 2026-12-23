// Runs the report on a small made-up client and server tree.
package main

import (
	"os"
	"path/filepath"
	"reflect"
	"testing"
)

func write(t *testing.T, path, body string) {
	t.Helper()
	if err := os.MkdirAll(filepath.Dir(path), 0o755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(path, []byte(body), 0o644); err != nil {
		t.Fatal(err)
	}
}

func TestBuildReportSortsCallsByHandlerKind(t *testing.T) {
	root := t.TempDir()
	client := filepath.Join(root, "client")
	server := filepath.Join(root, "server")
	write(t, filepath.Join(client, "A.as"),
		`remote.call("real", null); remote.call("gone"); remote.call("empty"); global.call("panel"); remote.call("fromTable"); remote.call("twice");`)
	write(t, filepath.Join(server, "item", "h.go"),
		`package item; func f(d D) { d.Register("real", h); d.Register("twice", h); d.Register("extra", h) }`)
	write(t, filepath.Join(server, "lotto", "h.go"),
		`package lotto; func f(d D) { for _, r := range []string{"fromTable", "notCalled"} { d.Register(r, h) } }`)
	write(t, filepath.Join(server, "stub", "h.go"),
		`package stub; func f(d D) { for _, m := range []string{"empty", "twice"} { d.Register(m, h) } }`)
	write(t, filepath.Join(server, "activity", "backlog_panels.go"),
		`package activity; func f(d D) { register := func(m string, b B) { d.Register(m, b) }; register("panel", b) }`)

	got, err := buildReport(client, server)
	if err != nil {
		t.Fatal(err)
	}

	want := report{
		client: 6, server: 6,
		missing: []string{"gone"}, stub: []string{"empty"}, starter: []string{"panel"},
		both: []string{"twice"}, unused: []string{"extra"},
	}
	if !reflect.DeepEqual(got, want) {
		t.Fatalf("report = %+v, want %+v", got, want)
	}
}
