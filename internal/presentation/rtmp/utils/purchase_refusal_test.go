package utils

import (
	"errors"
	"testing"
)

func TestPurchaseRefusal(t *testing.T) {
	for text, want := range map[string]string{
		"inventory full":                      "Mua thất bại: túi đã đầy.",
		"not enough gold bind":                "Mua thất bại: không đủ vàng khóa.",
		"not enough gold":                     "Mua thất bại: không đủ vàng.",
		"vật phẩm này không được bày bán":     "Mua thất bại: vật phẩm này không được bày bán.",
		"dial tcp 10.0.0.1: connection reset": "Mua thất bại.",
	} {
		if got := PurchaseRefusal(errors.New(text)); got != want {
			t.Errorf("PurchaseRefusal(%q) = %q, want %q", text, got, want)
		}
	}
}
