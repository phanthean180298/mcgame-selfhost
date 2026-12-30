package rewardbook

import "testing"

func TestRatesMustAddUpToTheTotal(t *testing.T) {
	columns := Percents([]string{"a", "b"}, []string{"A", "B"})
	book := New(Table{Key: "test_total", Group: GroupRate, Labels: []string{"Một"}, Fields: columns, Total: 100, Rows: Rows(columns, []float64{95, 5})})
	for name, row := range map[string]Row{"too little": {"a": 0, "b": 0}, "too much": {"a": 100, "b": 5}, "below nothing": {"a": 105, "b": -5}} {
		if Apply(map[string][]Row{"test_total": {row}}) == nil || book.Row(0).Int("a") != 95 {
			t.Errorf("%s was taken", name)
		}
	}
	if err := Apply(map[string][]Row{"test_total": {{"a": 40, "b": 60}}}); err != nil || book.Row(0).Int("b") != 60 {
		t.Fatalf("a fitting row was refused: %v", err)
	}
}

func TestNewRates(t *testing.T) {
	book := NewRates(Table{Key: "test_rates", Labels: CountLabels("viên", 2, 3)}, 10, 20, 30)
	if tables := Tables(); tables[len(tables)-1].Group != GroupRate || tables[len(tables)-1].Labels[2] != "4 viên" {
		t.Fatal("the table is not one of the page of the rates")
	}
	if book.Rate(1) != 20 || book.Rate(3) != 0 || book.Rate(-1) != 0 {
		t.Fatal("rates are read by their place, and nothing outside")
	}
}
