package petarena

import (
	"reflect"
	"testing"
)

func order(action, id, target interface{}) map[string]interface{} {
	return map[string]interface{}{"action": action, "id": id, "t": target, "level": 1.0}
}

func TestOrdersOf(t *testing.T) {
	long := make([]interface{}, MostOrders+6)
	for index := range long {
		long[index] = order(-50.0, 1200.0, 2.0)
	}
	cases := map[string]struct {
		raw  interface{}
		want []Order
	}{
		"nothing written": {nil, []Order{}},
		"places left empty are skipped": {
			[]interface{}{order(-50.0, 5345.0, "54"), nil, order(-50.0, 1001.0, 3.0)},
			[]Order{{5345, 54}, {PlainGuard, TargetWeakest}},
		},
		"a list with holes arrives by its index": {
			map[string]interface{}{"2": order(-50.0, "1200", 4.0), "0": order(-10.0, 0.0, 1.0)},
			[]Order{{PlainBlow, TargetByChance}, {1200, TargetFastest}},
		},
		"attack and defence without a skill": {
			[]interface{}{order(-10.0, nil, 2.0), order(-20.0, nil, nil)},
			[]Order{{PlainBlow, TargetStrongest}, {PlainGuard, TargetByChance}},
		},
		"unknown targets become chance": {
			[]interface{}{order(-50.0, 1200.0, 49.0), order(-50.0, 1200.0, "55"), order(-50.0, 1200.0, -1.0)},
			[]Order{{1200, TargetByChance}, {1200, TargetByChance}, {1200, TargetByChance}},
		},
		"unknown actions are dropped": {
			[]interface{}{order(-30.0, 1200.0, 1.0), order(-50.0, -7.0, 1.0), "text"},
			[]Order{},
		},
	}
	for name, test := range cases {
		if got := OrdersOf(test.raw); !reflect.DeepEqual(got, test.want) {
			t.Errorf("%s: got %v, want %v", name, got, test.want)
		}
	}
	if got := len(OrdersOf(long)); got != MostOrders {
		t.Errorf("at most %d orders, got %d", MostOrders, got)
	}
}

func TestCleanTeam_KeepsOnlyWhatAFightNeeds(t *testing.T) {
	conf := map[string]interface{}{
		"5":  map[string]interface{}{"pid": 77.0, "pos": 9.0, "junk": "x", "cmdList": []interface{}{nil, order(-50.0, 5345.0, "52")}},
		"6":  map[string]interface{}{"pid": 0.0},
		"7":  "text",
		"8":  map[string]interface{}{"pid": "78"},
		"10": map[string]interface{}{"pid": 79.0},
	}
	want := map[string]interface{}{
		"5": map[string]interface{}{"pid": int64(77), "pos": 5, "cmdList": []interface{}{
			nil, map[string]interface{}{"action": -50, "id": 5345, "level": 1, "t": 52},
		}},
		"8": map[string]interface{}{"pid": int64(78), "pos": 8, "cmdList": []interface{}{}},
	}
	if got := CleanTeam(conf, 5, 9); !reflect.DeepEqual(got, want) {
		t.Fatalf("got %v, want %v", got, want)
	}
	if got := CleanTeam(nil, 1, 5); len(got) != 0 {
		t.Fatalf("no team: %v", got)
	}
}

func TestCleanTeam_ReadsItsOwnResult(t *testing.T) {
	once := CleanTeam(map[string]interface{}{"5": map[string]interface{}{"pid": 77.0, "cmdList": []interface{}{nil, order(-50.0, 5345.0, "52")}}}, 5, 9)
	if twice := CleanTeam(once, 5, 9); !reflect.DeepEqual(once, twice) {
		t.Fatalf("got %v, want %v", twice, once)
	}
}
