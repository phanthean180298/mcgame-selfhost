// Puts the Vietnamese texts of docs/database/translations.json into the game. That file is the one place to correct
// them; the packer of client-web reads it too. Each entry names a table, a column, the rows, the text the original had
// and the text the game shows.
//
//	go run ./cmd/gametexts seeds   writes the texts into supabase/seeds
//	go run ./cmd/gametexts sql     prints the same change for a database that is already filled
//
// The server reads the size of a hit from the description of a skill, so a changed skill text can change a fight.
package main

import (
	"encoding/json"
	"fmt"
	"io"
	"maps"
	"os"
	"path/filepath"
	"slices"
	"strconv"
	"strings"
)

const (
	translationsFile = "docs/database/translations.json"
	seedFolder       = "supabase/seeds"
)

type entry struct {
	IDs  []int  `json:"ids"`
	Was  string `json:"was"`
	Text string `json:"text"`
}

type translations map[string]map[string][]entry

func main() {
	if err := run(os.Args[1:], os.Stdout); err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
}

func run(args []string, out io.Writer) error {
	if len(args) != 1 || (args[0] != "seeds" && args[0] != "sql") {
		return fmt.Errorf("usage: gametexts seeds|sql")
	}
	texts, err := readTranslations(translationsFile)
	if err != nil {
		return err
	}
	if args[0] == "sql" {
		_, err = io.WriteString(out, updates(texts))
		return err
	}
	return writeSeeds(texts, seedFolder)
}

func readTranslations(name string) (translations, error) {
	raw, err := os.ReadFile(name)
	if err != nil {
		return nil, fmt.Errorf("read translations: %w", err)
	}
	texts := translations{}
	if err := json.Unmarshal(raw, &texts); err != nil {
		return nil, fmt.Errorf("parse %s: %w", name, err)
	}
	return texts, nil
}

func quoted(text string) string { return "'" + strings.ReplaceAll(text, "'", "''") + "'" }

func updates(texts translations) string {
	out := &strings.Builder{}
	for _, table := range slices.Sorted(maps.Keys(texts)) {
		for _, column := range slices.Sorted(maps.Keys(texts[table])) {
			rows := []string{}
			for _, e := range texts[table][column] {
				for _, id := range e.IDs {
					rows = append(rows, fmt.Sprintf("  (%d, %s)", id, quoted(e.Text)))
				}
			}
			fmt.Fprintf(out, "update \"data\".%q as \"d\" set %q = \"v\".\"words\"\nfrom (values\n%s\n) as \"v\" (\"id\", \"words\")\nwhere \"d\".\"id\" = \"v\".\"id\" and \"d\".%q is distinct from \"v\".\"words\";\n\n",
				table, column, strings.Join(rows, ",\n"), column)
		}
	}
	return out.String()
}

func writeSeeds(texts translations, folder string) error {
	for _, table := range slices.Sorted(maps.Keys(texts)) {
		name := filepath.Join(folder, table+".sql")
		raw, err := os.ReadFile(name)
		if err != nil {
			return fmt.Errorf("read seed: %w", err)
		}
		changed, err := translateSeed(string(raw), texts[table])
		if err != nil {
			return fmt.Errorf("%s: %w", name, err)
		}
		if changed == string(raw) {
			continue
		}
		if err := os.WriteFile(name, []byte(changed), 0o644); err != nil {
			return fmt.Errorf("write seed: %w", err)
		}
	}
	return nil
}

func translateSeed(seed string, columns map[string][]entry) (string, error) {
	wanted := map[string]string{}
	for column, entries := range columns {
		for _, e := range entries {
			for _, id := range e.IDs {
				wanted[column+" "+strconv.Itoa(id)] = e.Text
			}
		}
	}
	out, last, found := &strings.Builder{}, 0, 0
	for _, value := range seedValues(seed) {
		text, ok := wanted[value.column+" "+value.id]
		if !ok {
			continue
		}
		found++
		out.WriteString(seed[last:value.from])
		out.WriteString(quoted(text))
		last = value.to
	}
	if found != len(wanted) {
		return "", fmt.Errorf("%d texts to place, %d rows found", len(wanted), found)
	}
	out.WriteString(seed[last:])
	return out.String(), nil
}
