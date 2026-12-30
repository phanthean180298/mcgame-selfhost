// Reward tables that used to be written in the code only. A package names its table once, with the rows the game
// started with; the dashboard may keep other rows, which replace them while the server runs. Every cell is a number.
// A table with labels has one row for each label, so rows can be changed but not added or taken away. Rows that do
// not fit the columns, or do not add up to the total of the table, are refused and the table keeps what it had, so a
// bad edit never takes a reward away.
package rewardbook

import (
	"errors"
	"fmt"
	"math"
	"slices"
	"sync/atomic"
)

const (
	KindNumber = "number"
	KindItem   = "item"
	KindMedal  = "medal"
	KindTitle  = "title"
	KindPet    = "pet"

	maxID    = 1_000_000
	MaxCount = 9_999
	maxRows  = 500

	totalSlack = 1e-6
)

type Field struct {
	Key   string  `json:"key"`
	Label string  `json:"label"`
	Kind  string  `json:"kind"`
	Low   float64 `json:"low"`
	High  float64 `json:"high"`
	Whole bool    `json:"whole"`
}

type Row map[string]float64

func (r Row) Int(key string) int { return int(r[key]) }

type Table struct {
	Key    string   `json:"key"`
	Group  string   `json:"group"`
	Title  string   `json:"title"`
	Note   string   `json:"note"`
	Shown  bool     `json:"shown"`
	Labels []string `json:"labels"`
	Fields []Field  `json:"fields"`
	Total  float64  `json:"total,omitempty"`
	Rows   []Row    `json:"rows"`
}

type Book struct {
	table Table
	rows  atomic.Pointer[[]Row]
}

var books []*Book

func Number(key, label string, low, high float64) Field {
	return Field{Key: key, Label: label, Kind: KindNumber, Low: low, High: high, Whole: true}
}

func Decimal(key, label string, low, high float64) Field {
	return Field{Key: key, Label: label, Kind: KindNumber, Low: low, High: high}
}

func Item() Field {
	return Field{Key: "item", Label: "Vật phẩm", Kind: KindItem, Low: 1, High: maxID, Whole: true}
}

func Count() Field { return Number("count", "Số lượng", 1, MaxCount) }

func OrNone(field Field) Field {
	field.Low = 0
	return field
}

func Medal() Field {
	return Field{Key: "medal", Label: "Ấn chương", Kind: KindMedal, High: maxID, Whole: true}
}

func Title() Field {
	return Field{Key: "title", Label: "Danh hiệu", Kind: KindTitle, High: maxID, Whole: true}
}

func Pet() Field {
	return Field{Key: "pet", Label: "Pet", Kind: KindPet, Low: 1, High: maxID, Whole: true}
}

func Rows(fields []Field, values ...[]float64) []Row {
	rows := make([]Row, len(values))
	for i, cells := range values {
		rows[i] = make(Row, len(fields))
		for at, field := range fields {
			rows[i][field.Key] = cells[at]
		}
	}
	return rows
}

func New(table Table) *Book {
	if err := table.Check(table.Rows); err != nil {
		panic("rewardbook: " + table.Key + ": " + err.Error())
	}
	if slices.ContainsFunc(books, func(b *Book) bool { return b.table.Key == table.Key }) {
		panic("rewardbook: two tables are named " + table.Key)
	}
	book := &Book{table: table}
	book.rows.Store(&table.Rows)
	books = append(books, book)
	return book
}

func (b *Book) Rows() []Row { return *b.rows.Load() }

func (b *Book) Row(at int) Row {
	rows := b.Rows()
	if at < 0 || at >= len(rows) {
		return Row{}
	}
	return rows[at]
}

func (b *Book) Set(rows []Row) error {
	if rows == nil {
		rows = b.table.Rows
	}
	if err := b.table.Check(rows); err != nil {
		return err
	}
	b.rows.Store(&rows)
	return nil
}

func (b *Book) Where(key string, value int) []Row {
	found := []Row{}
	for _, row := range b.Rows() {
		if row.Int(key) == value {
			found = append(found, row)
		}
	}
	return found
}

func (t Table) Check(rows []Row) error {
	if len(rows) > maxRows {
		return fmt.Errorf("%d rows, at most %d", len(rows), maxRows)
	}
	if len(t.Labels) > 0 && len(rows) != len(t.Labels) {
		return fmt.Errorf("%d rows for %d labels", len(rows), len(t.Labels))
	}
	for at, row := range rows {
		if len(row) != len(t.Fields) {
			return fmt.Errorf("row %d has %d cells of %d", at+1, len(row), len(t.Fields))
		}
		sum := 0.0
		for _, field := range t.Fields {
			value, ok := row[field.Key]
			if !ok || !(value >= field.Low && value <= field.High) || field.Whole && value != float64(int64(value)) {
				return fmt.Errorf("row %d: %s does not fit", at+1, field.Key)
			}
			sum += value
		}
		if t.Total > 0 && math.Abs(sum-t.Total) > totalSlack {
			return fmt.Errorf("row %d adds up to %v of %v", at+1, sum, t.Total)
		}
	}
	return nil
}

func Tables() []Table {
	tables := make([]Table, len(books))
	for i, book := range books {
		tables[i] = book.table
	}
	return tables
}

func Apply(edited map[string][]Row) error {
	problems := []error{}
	for _, book := range books {
		if err := book.Set(edited[book.table.Key]); err != nil {
			problems = append(problems, fmt.Errorf("reward table %s kept as it was: %w", book.table.Key, err))
		}
	}
	return errors.Join(problems...)
}
