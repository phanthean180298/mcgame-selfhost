// What the player reads when a purchase is refused. Reasons the services already give in Vietnamese pass through,
// known English ones are translated, and anything else (a broken setup, a database error) stays in the log only.
package utils

import (
	"strings"
	"unicode"
)

const purchaseFailed = "Mua thất bại"

var purchaseReasons = [...]struct{ english, vietnamese string }{
	{"inventory full", "túi đã đầy"},
	{"the bag has no room", "túi đã đầy"},
	{"not enough gold bind", "không đủ vàng khóa"},
	{"not enough gold bound", "không đủ vàng khóa"},
	{"not enough gold", "không đủ vàng"},
	{"not enough silver bound", "không đủ bạc khóa"},
	{"not enough silver", "không đủ bạc"},
	{"not enough points", "không đủ điểm"},
	{"invalid purchase amount", "số lượng không hợp lệ"},
	{"not found", "không có vật phẩm này"},
	{"no price defined", "vật phẩm này không được bày bán"},
}

func PurchaseRefusal(err error) string {
	if err == nil {
		return purchaseFailed
	}
	text := err.Error()
	lower := strings.ToLower(text)
	for _, reason := range purchaseReasons {
		if strings.Contains(lower, reason.english) {
			return purchaseFailed + ": " + reason.vietnamese + "."
		}
	}
	if strings.IndexFunc(text, func(r rune) bool { return r > unicode.MaxASCII }) >= 0 {
		return purchaseFailed + ": " + text + "."
	}
	return purchaseFailed + "."
}
