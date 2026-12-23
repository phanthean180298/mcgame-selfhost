// Tests for what the client receives and for hostile input.
package mail

import (
	"math"
	"slices"
	"testing"
	"time"

	amf0 "github.com/yutopp/go-amf0"
	appmail "mcgame-server/internal/application/mail"
	"mcgame-server/internal/domain/item"
)

func TestToClient_EscapesMarkupAndHidesClaimedGift(t *testing.T) {
	m := &appmail.Mail{ID: 3, RecipientID: 9, Text: `<a href="event:x">a&b</a>`, Money: 5, TemplateID: 7, ItemType: item.ItemTypeEquipment, StackCount: 1, CreatedAt: time.UnixMilli(1000)}
	got := toClient(m)
	if got["text"] != `&lt;a href="event:x"&gt;a&amp;b&lt;/a&gt;` {
		t.Fatalf("text = %v", got["text"])
	}
	if got["itemType"] != 19.0 || got["money"] != 5.0 || got["readDate"] != -1.0 || got["date"] != 1000.0 {
		t.Fatalf("payload = %v", got)
	}
	m.Claimed = true
	if got = toClient(m); got["itemType"] != -1.0 || got["money"] != 0.0 {
		t.Fatalf("claimed payload = %v", got)
	}
}

func TestParseMailID_RejectsHostileNumbers(t *testing.T) {
	for _, value := range []interface{}{nil, "1", true, 0.0, -1.0, 1.5, math.NaN(), math.Inf(1), 1e300} {
		if id, ok := parseMailID(value); ok {
			t.Errorf("%v became %d", value, id)
		}
	}
	for _, list := range []interface{}{
		[]interface{}{2.0, "x", -1.0, 4.0},
		amf0.ECMAArray{"0": 2.0, "1": 4.0, "length": 2.0},
	} {
		if ids := parseMailIDs(list); !slices.Equal(slices.Sorted(slices.Values(ids)), []int64{2, 4}) {
			t.Errorf("ids = %v", ids)
		}
	}
	if ids := parseMailIDs("1 or 1=1"); len(ids) != 0 {
		t.Errorf("a string became %v", ids)
	}
}

func TestCarriesAssets(t *testing.T) {
	plain := map[string]interface{}{"money": 0.0, "gold": 0.0, "codFlag": -1.0, "codMoney": 0.0, "codGold": 0.0, "id": -1.0, "type": -1.0, "subject": "x"}
	if carriesAssets(plain) {
		t.Fatal("a text mail was refused")
	}
	for key, value := range map[string]interface{}{"money": 1.0, "gold": math.NaN(), "codFlag": 1.0, "id": 12.0, "codGold": "5"} {
		if !carriesAssets(map[string]interface{}{key: value}) {
			t.Errorf("%s = %v was accepted", key, value)
		}
	}
}
