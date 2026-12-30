// Chances of the workshops and of the maps. They are ordinary reward tables of one group, so the page of the rates
// shows and edits them, and a change is used by the very next try.
package rewardbook

import "fmt"

const GroupRate = "Tỉ lệ"

const rateKey = "rate"

func Percent(key, label string) Field { return Number(key, label, 0, 100) }

func Percents(keys, labels []string) []Field {
	fields := make([]Field, len(keys))
	for i, key := range keys {
		fields[i] = Percent(key, labels[i])
	}
	return fields
}

func NewRates(table Table, values ...float64) *Book {
	table.Group = GroupRate
	if table.Fields == nil {
		table.Fields = []Field{Percent(rateKey, "Tỉ lệ %")}
	}
	table.Rows = make([]Row, len(values))
	for i, value := range values {
		table.Rows[i] = Row{table.Fields[0].Key: value}
	}
	return New(table)
}

func (b *Book) Rate(at int) int { return b.Row(at).Int(rateKey) }

func CountLabels(of string, first, count int) []string {
	labels := make([]string, count)
	for i := range labels {
		labels[i] = fmt.Sprintf("%d %s", first+i, of)
	}
	return labels
}
