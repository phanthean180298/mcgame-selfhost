package main

import (
	"bytes"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestPickCopy(t *testing.T) {
	root := t.TempDir()
	if err := os.MkdirAll(filepath.Join(root, "base"), 0o700); err != nil {
		t.Fatal(err)
	}
	for _, name := range []string{"20261222T040000Z", "20261223T040000Z"} {
		if err := os.WriteFile(filepath.Join(root, "base", name+".tar"+encryptedSuffix), nil, 0o600); err != nil {
			t.Fatal(err)
		}
	}
	for moment, want := range map[string]string{
		"2026-12-23 11:26:40.862805+07": "20261223T040000Z",
		"2026-12-23 10:59:59+07:00":     "20261222T040000Z",
		"2026-12-23T03:00:00Z":          "20261222T040000Z",
		"2026-12-22 10:00:00+07":        "",
		"2026-12-23 11:26:40":           "",
		"tomorrow":                      "",
	} {
		var out bytes.Buffer
		err := pickCopy(root, moment, &out)
		if (err == nil) != (want != "") || !strings.Contains(out.String(), want) {
			t.Errorf("%s: %q, %v", moment, out.String(), err)
		}
	}
}
