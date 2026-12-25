// Tests for the report the admin page reads.
package main

import (
	"errors"
	"os"
	"path/filepath"
	"testing"
	"time"
)

func TestReportSQL(t *testing.T) {
	at := time.Date(2026, 12, 25, 4, 0, 0, 0, time.UTC)
	for want, got := range map[string]string{
		`select public.record_backup_status(true, E'2026-12-25T04:00:00Z', 7, null)`: reportSQL(nil, at, 7),
		`select public.record_backup_status(false, null, 0, E'can''t open C:\\x')`:   reportSQL(errors.New(`can't open C:\x`), time.Time{}, 0),
	} {
		if got != want {
			t.Fatalf("got  %s\nwant %s", got, want)
		}
	}
}

func TestTreeSize(t *testing.T) {
	root := t.TempDir()
	if err := os.WriteFile(filepath.Join(root, "a"), []byte("12345"), 0o600); err != nil {
		t.Fatal(err)
	}
	if size := treeSize(root); size != 5 {
		t.Fatalf("size %d", size)
	}
	if size := treeSize(filepath.Join(root, "missing")); size != 0 {
		t.Fatalf("missing folder: %d", size)
	}
}
