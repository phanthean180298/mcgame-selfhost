// The rune list holds every stat of the approved list for characters and pets, in 4 colours and 10 levels, and each stat
// reaches a value of the fight. Owner, 29 December 2026: runes that the spirit vessel stats need and the list lacks are added.
package dress

import (
	"os"
	"regexp"
	"strconv"
	"testing"

	domainchar "mcgame-server/internal/domain/character"
	domainpet "mcgame-server/internal/domain/pet"
)

const (
	runeColours = 4
	runeLevels  = 10
	petRuneKind = 2
)

var runeRow = regexp.MustCompile(`(?m)^\t\(\d+, \d+, \d+, \d+, \d+, (\d+), (\d+), '[^']*', \d+, [\d.]+, [\d.]+, (\d+), (\d+), \d+, \d+\)`)

func TestRuneListIsWhole(t *testing.T) {
	seed, err := os.ReadFile("../../../supabase/seeds/data_tbl_deco_rune.sql")
	if err != nil {
		t.Fatal(err)
	}
	found := map[[3]int]map[string]bool{}
	for _, row := range runeRow.FindAllStringSubmatch(string(seed), -1) {
		kind, _ := strconv.Atoi(row[1])
		prop, _ := strconv.Atoi(row[3])
		colour, _ := strconv.Atoi(row[4])
		key := [3]int{kind, prop, colour}
		if found[key] == nil {
			found[key] = map[string]bool{}
		}
		found[key][row[2]] = true
	}
	for _, prop := range []int{1, 4, 5, 6, 7, 8, 9, 11, 13, 14, 31, 32, 34, 58, 59, 60, 61, 62, 63} {
		for kind := 1; kind <= petRuneKind; kind++ {
			for colour := 2; colour < 2+runeColours; colour++ {
				if got := len(found[[3]int{kind, prop, colour}]); got != runeLevels {
					t.Errorf("kind %d, stat %d, colour %d: %d levels", kind, prop, colour, got)
				}
			}
		}
		if domainchar.CommonFeaturePropToStat(prop) == 0 {
			t.Errorf("stat %d reaches no value of a character", prop)
		}
		bonuses := domainpet.NewSkillStatBonuses()
		bonuses.AddFeatureProp(prop, 1)
		if bonuses.IsZero() || bonuses.Named[""] != 0 {
			t.Errorf("stat %d reaches no value of a pet", prop)
		}
	}
}
