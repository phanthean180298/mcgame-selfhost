package item

import (
	"reflect"
	"testing"

	"mcgame-server/internal/domain/rewardbook"
)

func shownNow(t *testing.T, key string) interface{} {
	t.Helper()
	answer, err := (&Handler{}).shownRates(nil, nil)
	if err != nil {
		t.Fatal(err)
	}
	return answer.(map[string]interface{})[key]
}

func TestAWindowGetsTheChancesInUse(t *testing.T) {
	t.Cleanup(func() { _ = composeRates.Set(nil) })
	if got, want := shownNow(t, "rate_compose"), []interface{}{[]interface{}{20.0}, []interface{}{6.0}}; !reflect.DeepEqual(got, want) {
		t.Fatalf("before a change %v, want %v", got, want)
	}
	if err := composeRates.Set([]rewardbook.Row{{"rate": 25}, {"rate": 7}}); err != nil {
		t.Fatal(err)
	}
	if got, want := shownNow(t, "rate_compose"), []interface{}{[]interface{}{25.0}, []interface{}{7.0}}; !reflect.DeepEqual(got, want) {
		t.Fatalf("after a change %v, want %v", got, want)
	}
	if got := shownNow(t, "rate_star").([]interface{})[4]; !reflect.DeepEqual(got, []interface{}{70.0, 95.0}) {
		t.Errorf("star 5 is %v", got)
	}
	if shownNow(t, "rate_craft") != nil {
		t.Error("a table no window reads this way is told too")
	}
}
