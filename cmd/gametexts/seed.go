// Finds every value of a seed file with its column and the id of its row. The files are written by pg_dump:
// "INSERT INTO table (columns) VALUES", then one row in brackets after another, the last one closed by a semicolon.
package main

import "strings"

const (
	insertStart = "\nINSERT INTO "
	valuesWord  = ") VALUES"
)

type seedValue struct {
	column, id string
	from, to   int
}

func seedValues(seed string) []seedValue {
	found := []seedValue{}
	for at := 0; ; {
		next := strings.Index(seed[at:], insertStart)
		if next < 0 {
			return found
		}
		at += next + len(insertStart)
		open := at + strings.Index(seed[at:], "(")
		end := at + strings.Index(seed[at:], valuesWord)
		columns := strings.Split(strings.ReplaceAll(seed[open+1:end], `"`, ""), ", ")
		rows, stop := rowsAt(seed, end+len(valuesWord), columns)
		found = append(found, rows...)
		at = stop
	}
}

func rowsAt(seed string, at int, columns []string) ([]seedValue, int) {
	found := []seedValue{}
	for at < len(seed) && seed[at] != ';' {
		if seed[at] != '(' {
			at++
			continue
		}
		id := ""
		for index := 0; seed[at] != ')'; index++ {
			at++
			for seed[at] == ' ' {
				at++
			}
			to := valueEnd(seed, at)
			if index == 0 {
				id = seed[at:to]
			}
			found = append(found, seedValue{column: strings.TrimSpace(columns[index]), id: id, from: at, to: to})
			at = to
		}
		at++
	}
	return found, at
}

func valueEnd(seed string, at int) int {
	if seed[at] != '\'' {
		return at + strings.IndexAny(seed[at:], ",)")
	}
	for at++; ; at++ {
		if seed[at] != '\'' {
			continue
		}
		if at+1 >= len(seed) || seed[at+1] != '\'' {
			return at + 1
		}
		at++
	}
}
