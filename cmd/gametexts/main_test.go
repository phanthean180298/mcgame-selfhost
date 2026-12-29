// Keeps Chinese, Japanese and Korean letters out of everything a player can read: the seeds, the texts in the server's
// code and in client-web, and the translations themselves. hidden lists the columns nobody sees.
package main

import (
	"io/fs"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"testing"
)

const root = "../.."

var foreignLetters = regexp.MustCompile(`[\p{Han}\p{Hiragana}\p{Katakana}\p{Hangul}]`)

var hidden = map[string]bool{
	"data_tbl_npc script_off": true, "data_tbl_npc at": true, "data_tbl_sceneitem_template name": true,
	"data_tbl_skill script_req_l": true, "data_tbl_quest_loop script_get": true, "data_tbl_quest_loop script_give_up": true,
	"data_tbl_maze result_script": true,
}

// The words of a rule that reads original skill texts, and the letter a label of the original program is cut at.
var hiddenFiles = map[string]bool{"internal/application/combat/skill_text.go": true, "client-web/tools/pack/fieldTable.ts": true}

func TestSeedsShowNoForeignLetters(t *testing.T) {
	files, err := filepath.Glob(filepath.Join(root, seedFolder, "*.sql"))
	if err != nil || len(files) == 0 {
		t.Fatalf("no seeds: %v", err)
	}
	for _, file := range files {
		raw, err := os.ReadFile(file)
		if err != nil {
			t.Fatal(err)
		}
		if !foreignLetters.Match(raw) {
			continue
		}
		table, seed := strings.TrimSuffix(filepath.Base(file), ".sql"), string(raw)
		for _, value := range seedValues(seed) {
			if text := seed[value.from:value.to]; foreignLetters.MatchString(text) && !hidden[table+" "+value.column] {
				t.Errorf("%s %s of row %s: %.120s", table, value.column, value.id, text)
			}
		}
	}
}

func TestCodeShowsNoForeignLetters(t *testing.T) {
	for _, folder := range []string{"internal", "cmd", "client-web/src", "client-web/tools"} {
		err := filepath.WalkDir(filepath.Join(root, folder), func(path string, file fs.DirEntry, err error) error {
			if err != nil || file.IsDir() {
				return err
			}
			name, _ := filepath.Rel(root, path)
			switch filepath.Ext(name) {
			case ".go", ".ts", ".mjs", ".css", ".html", ".json":
			default:
				return nil
			}
			if hiddenFiles[filepath.ToSlash(name)] || strings.HasSuffix(name, "_test.go") {
				return nil
			}
			raw, err := os.ReadFile(path)
			if found := foreignLetters.Find(raw); found != nil {
				t.Errorf("%s has %s", name, found)
			}
			return err
		})
		if err != nil {
			t.Fatal(err)
		}
	}
}

func TestTranslationsAreInTheSeeds(t *testing.T) {
	texts, err := readTranslations(filepath.Join(root, translationsFile))
	if err != nil {
		t.Fatal(err)
	}
	for table, columns := range texts {
		for column, entries := range columns {
			for _, e := range entries {
				if foreignLetters.MatchString(e.Text) {
					t.Errorf("%s %s %v is not translated: %s", table, column, e.IDs, e.Text)
				}
			}
		}
		raw, err := os.ReadFile(filepath.Join(root, seedFolder, table+".sql"))
		if err != nil {
			t.Fatal(err)
		}
		if same, err := translateSeed(string(raw), columns); err != nil || same != string(raw) {
			t.Errorf("%s differs from the translations (%v): run go run ./cmd/gametexts seeds", table, err)
		}
	}
}

func TestTranslateSeedKeepsTheRest(t *testing.T) {
	seed := "\nINSERT INTO \"data\".\"x\" (\"id\", \"name\", \"n\") VALUES\n\t(1, 'it''s (a), b', 2),\n\t(2, NULL, -1);\n"
	got, err := translateSeed(seed, map[string][]entry{"name": {{IDs: []int{1}, Text: "của 'ta'"}}})
	want := strings.Replace(seed, "'it''s (a), b'", "'của ''ta'''", 1)
	if err != nil || got != want {
		t.Fatalf("got %q, %v", got, err)
	}
	if _, err := translateSeed(seed, map[string][]entry{"name": {{IDs: []int{3}, Text: "x"}}}); err == nil {
		t.Fatal("a row that is not there must be reported")
	}
}
