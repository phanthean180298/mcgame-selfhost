package shop

import (
	"math"
	"reflect"
	"testing"

	appshop "mcgame-server/internal/application/shop"
)

func TestShownPrice_OnlyAListIsAPrice(t *testing.T) {
	pair := func(kind, amount interface{}) interface{} { return []interface{}{kind, amount} }
	list := func(entries ...interface{}) []interface{} { return []interface{}{1.0, 2.0, entries} }
	for name, tc := range map[string]struct {
		args []interface{}
		want []appshop.Price
	}{
		"no price":        {[]interface{}{1.0, 2.0}, nil},
		"number of Flash": {[]interface{}{1.0, 2.0, 3.0}, nil},
		"two currencies":  {list(pair(-2.0, 5.0), pair(12.0, 1.0)), []appshop.Price{{Kind: -2, Amount: 5}, {Kind: 12, Amount: 1}}},
		"empty list":      {list(), unreadablePrice},
		"half a pair":     {list([]interface{}{-2.0}), unreadablePrice},
		"text":            {list(pair("-2", 5.0)), unreadablePrice},
		"broken amount":   {list(pair(-2.0, math.NaN())), unreadablePrice},
		"half gold":       {list(pair(-2.0, 0.5)), unreadablePrice},
	} {
		if got := shownPrice(tc.args, 2); !reflect.DeepEqual(got, tc.want) {
			t.Fatalf("%s: %v, want %v", name, got, tc.want)
		}
	}
}

func TestToLivePrices_IsWhatTheClientReads(t *testing.T) {
	got := toLivePrices(appshop.LivePrices{Goods: map[int64][]appshop.Price{7: {{Kind: -2, Amount: 5}}}, Closed: []int64{8}})
	want := map[string]interface{}{"goods": map[string]interface{}{"7": []interface{}{[]interface{}{-2.0, 5.0}}}, "closed": []interface{}{8.0}}
	if !reflect.DeepEqual(got, want) {
		t.Fatalf("got %v", got)
	}
}
