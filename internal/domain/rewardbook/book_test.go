package rewardbook

import "testing"

func TestBookTakesOnlyRowsThatFit(t *testing.T) {
	fields := []Field{Number("floor", "Tầng", 1, 5), Item(), Count()}
	book := New(Table{Key: "test_free", Fields: fields, Rows: Rows(fields, []float64{1, 100, 2}, []float64{1, 101, 1}, []float64{2, 102, 1})})
	fixed := New(Table{Key: "test_fixed", Labels: []string{"Một"}, Fields: []Field{Decimal("rate", "Lần", 0, 2)}, Rows: []Row{{"rate": 1.5}}})

	good := Row{"floor": 3, "item": 9, "count": 1}
	for name, rows := range map[string][]Row{
		"missing cell": {{"floor": 3, "item": 9}}, "unknown cell": {{"floor": 3, "item": 9, "extra": 1}},
		"too high": {{"floor": 6, "item": 9, "count": 1}}, "half an item": {{"floor": 3, "item": 9, "count": 1.5}}, "no item": {{"floor": 3, "item": 0, "count": 1}},
	} {
		if book.Set(rows) == nil {
			t.Errorf("%s was taken", name)
		}
	}
	if len(book.Where("floor", 1)) != 2 {
		t.Fatal("a refused edit changed the table")
	}
	if fixed.Set([]Row{{"rate": 1}, {"rate": 1}}) == nil || fixed.Set([]Row{}) == nil {
		t.Fatal("a table with labels changed its number of rows")
	}
	if err := Apply(map[string][]Row{"test_free": {good}, "test_fixed": {{"rate": 9}}}); err == nil {
		t.Fatal("a bad table was not reported")
	}
	if book.Row(0).Int("item") != 9 || fixed.Row(0)["rate"] != 1.5 {
		t.Fatal("the good table must change and the bad one stay")
	}
	if err := Apply(nil); err != nil || book.Row(0).Int("item") != 100 || len(book.Rows()) != 3 {
		t.Fatal("without an edit the rows of the code come back")
	}
	if len(book.Row(7)) != 0 {
		t.Fatal("a row that is not there must be empty")
	}
}

func TestPlaces(t *testing.T) {
	rows := Rows(PlaceFields(), []float64{1, 1, 7}, []float64{2, 5, 8})
	for rank, want := range map[int]int{0: 0, 1: 7, 5: 8, 6: 0} {
		got := Places(rows, rank)
		if want == 0 && len(got) != 0 || want != 0 && (len(got) != 1 || got[0] != want) {
			t.Errorf("rank %d: %v", rank, got)
		}
	}
}
