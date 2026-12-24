// Open-sourced by BaoLT

package stub

import (
	"testing"

	"go.uber.org/zap"
)

func TestLimitedShopIsAnswered(t *testing.T) {
	result, err := NewHandler(zap.NewNop()).emptyLimitedShop(nil, nil)
	if err != nil {
		t.Fatal(err)
	}
	if goods, ok := result.(map[string]interface{}); !ok || goods == nil || len(goods) != 0 {
		t.Fatalf("the shop panel waits for an empty list, got %#v", result)
	}
}
