// Tests for what the client receives and for hostile input.
package mail

import (
	"maps"
	"math"
	"slices"
	"testing"
	"time"

	amf0 "github.com/yutopp/go-amf0"
	appmail "mcgame-server/internal/application/mail"
	"mcgame-server/internal/domain/item"
	"mcgame-server/internal/domain/pet"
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

func TestToClient_ShowsThePaymentUntilClaimed(t *testing.T) {
	m := &appmail.Mail{ID: 3, SenderID: 4, CodGold: 7, Kept: appmail.Kept{Pet: &pet.Pet{ID: 12}}}
	got := toClient(m)
	if got["codFlag"] != 1.0 || got["codGold"] != 7.0 || got["codMoney"] != 0.0 || got["itemType"] != 39.0 || got["itemId"] != 12.0 || got["stackNum"] != 1.0 {
		t.Fatalf("payload = %v", got)
	}
	m.Claimed = true
	if got = toClient(m); got["codFlag"] != -1.0 || got["codGold"] != 0.0 || got["itemType"] != -1.0 {
		t.Fatalf("claimed payload = %v", got)
	}
}

func TestParseParcel(t *testing.T) {
	plain := map[string]interface{}{"money": 0.0, "gold": 0.0, "codFlag": -1.0, "codMoney": 5.0, "codGold": 6.0, "id": -1.0, "type": -1.0, "subject": "x"}
	for name, tc := range map[string]struct {
		change map[string]interface{}
		want   appmail.Parcel
		bad    bool
	}{
		"text only":       {},
		"money":           {change: map[string]interface{}{"money": 3.0, "gold": 4.0}, want: appmail.Parcel{Money: 3, Gold: 4}},
		"thing and price": {change: map[string]interface{}{"type": 9.0, "id": 12.0, "codFlag": 1.0}, want: appmail.Parcel{ItemID: 12, CodMoney: 5, CodGold: 6}},
		"pet":             {change: map[string]interface{}{"type": 39.0, "id": 12.0}, want: appmail.Parcel{PetID: 12}},
		"negative money":  {change: map[string]interface{}{"money": -3.0}},
		"other table":     {change: map[string]interface{}{"type": 29.0, "id": 12.0}, bad: true},
		"part of a coin":  {change: map[string]interface{}{"gold": 0.5}, bad: true},
		"not a number":    {change: map[string]interface{}{"gold": math.NaN()}, bad: true},
		"endless":         {change: map[string]interface{}{"money": math.Inf(1)}, bad: true},
		"text as money":   {change: map[string]interface{}{"money": "5"}, bad: true},
	} {
		payload := maps.Clone(plain)
		maps.Copy(payload, tc.change)
		got, err := parseParcel(payload)
		if (err != nil) != tc.bad || (!tc.bad && got != tc.want) {
			t.Errorf("%s: %+v, %v", name, got, err)
		}
	}
}

func TestMaySend_FollowsTheSwitches(t *testing.T) {
	h := &Handler{}
	if !h.maySend(appmail.Parcel{}) || h.maySend(appmail.Parcel{ItemID: 1}) {
		t.Fatal("without switches only text may go")
	}
	h.SetFeatures(func(name string) bool { return name == "trade" })
	if !h.maySend(appmail.Parcel{ItemID: 1}) || h.maySend(appmail.Parcel{ItemID: 1, CodGold: 1}) || h.maySend(appmail.Parcel{Money: 1}) {
		t.Fatal("money needs the switch of gold transfer")
	}
	h.SetFeatures(func(string) bool { return true })
	if !h.maySend(appmail.Parcel{ItemID: 1, CodGold: 1}) {
		t.Fatal("everything is switched on")
	}
}
