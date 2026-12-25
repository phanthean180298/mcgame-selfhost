// Open-sourced by BaoLT

package item

import "testing"

func TestParseSID_QuestAndPetBoundaries(t *testing.T) {
	cases := []struct {
		name          string
		sid           int
		expectedType  SlotType
		expectedIndex int
	}{
		{name: "bag upper boundary", sid: 2310, expectedType: SlotTypeBag, expectedIndex: 209},
		{name: "bag page 8", sid: 3001, expectedType: SlotTypeBag, expectedIndex: 210},
		{name: "bag page 20", sid: 3390, expectedType: SlotTypeBag, expectedIndex: 599},
		{name: "chest page 5", sid: 450, expectedType: SlotTypeBank, expectedIndex: 149},
		{name: "chest page 6", sid: 4001, expectedType: SlotTypeBank, expectedIndex: 150},
		{name: "chest page 20", sid: 4450, expectedType: SlotTypeBank, expectedIndex: 599},
		{name: "quest lower boundary", sid: 2311, expectedType: SlotTypeQuestBag, expectedIndex: 0},
		{name: "quest upper boundary", sid: 2340, expectedType: SlotTypeQuestBag, expectedIndex: 29},
		{name: "pet lower boundary", sid: 2341, expectedType: SlotTypePetItemBag, expectedIndex: 0},
		{name: "pet upper boundary", sid: 2370, expectedType: SlotTypePetItemBag, expectedIndex: 29},
		{name: "pet equipped lower boundary", sid: 1001, expectedType: SlotTypePetEquipped, expectedIndex: 0},
		{name: "pet equipped upper boundary", sid: 1200, expectedType: SlotTypePetEquipped, expectedIndex: 199},
	}

	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			slotType, slotIndex := ParseSID(tc.sid)
			if slotType != tc.expectedType {
				t.Fatalf("expected slotType=%d, got %d", tc.expectedType, slotType)
			}
			if slotIndex != tc.expectedIndex {
				t.Fatalf("expected slotIndex=%d, got %d", tc.expectedIndex, slotIndex)
			}
		})
	}
}

func TestCalculateSID_ParseSID_RoundTrip(t *testing.T) {
	cases := []struct {
		name      string
		slotType  SlotType
		slotIndex int
	}{
		{name: "bag first", slotType: SlotTypeBag, slotIndex: 0},
		{name: "bag last", slotType: SlotTypeBag, slotIndex: DefaultBagSlots - 1},
		{name: "bag page 7", slotType: SlotTypeBag, slotIndex: 209},
		{name: "bag page 8", slotType: SlotTypeBag, slotIndex: 210},
		{name: "chest last", slotType: SlotTypeBank, slotIndex: DefaultBankSlots - 1},
		{name: "quest first", slotType: SlotTypeQuestBag, slotIndex: 0},
		{name: "quest last", slotType: SlotTypeQuestBag, slotIndex: DefaultQuestBagSlots - 1},
		{name: "pet first", slotType: SlotTypePetItemBag, slotIndex: 0},
		{name: "pet last", slotType: SlotTypePetItemBag, slotIndex: DefaultPetItemBagSlots - 1},
		{name: "pet equipped first", slotType: SlotTypePetEquipped, slotIndex: 0},
		{name: "pet equipped last", slotType: SlotTypePetEquipped, slotIndex: 199},
	}

	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			it := &Item{SlotType: tc.slotType, SlotIndex: tc.slotIndex}
			sid := it.CalculateSID()
			parsedType, parsedIndex := ParseSID(sid)
			if parsedType != tc.slotType {
				t.Fatalf("expected parsed slotType=%d, got %d (sid=%d)", tc.slotType, parsedType, sid)
			}
			if parsedIndex != tc.slotIndex {
				t.Fatalf("expected parsed slotIndex=%d, got %d (sid=%d)", tc.slotIndex, parsedIndex, sid)
			}
		})
	}
}

func TestToDTO_IdentityFieldsCannotBeOverriddenByProperties(t *testing.T) {
	it := &Item{
		ID:         777,
		TemplateID: 2001,
		ItemType:   ItemTypeEquipment,
		SlotType:   SlotTypeBag,
		SlotIndex:  5,
		StackCount: 1,
		Properties: map[string]interface{}{
			"id":     "0",
			"itemId": "0",
			"sid":    0,
		},
	}

	dto := it.ToDTO()

	id, ok := dto["id"].(int64)
	if !ok || id != it.ID {
		t.Fatalf("expected dto id=%d, got %#v", it.ID, dto["id"])
	}

	itemID, ok := dto["itemId"].(int64)
	if !ok || itemID != it.ID {
		t.Fatalf("expected dto itemId=%d, got %#v", it.ID, dto["itemId"])
	}

	sid, ok := dto["sid"].(int)
	if !ok || sid != it.CalculateSID() {
		t.Fatalf("expected dto sid=%d, got %#v", it.CalculateSID(), dto["sid"])
	}
}

func TestToDTO_EmitsBindedAsClientFlagString(t *testing.T) {
	it := &Item{
		ID:         779,
		TemplateID: 2003,
		ItemType:   ItemTypeEquipment,
		SlotType:   SlotTypeBag,
		SlotIndex:  7,
		StackCount: 1,
		IsBound:    true,
	}

	dto := it.ToDTO()

	binded, ok := dto["binded"].(string)
	if !ok {
		t.Fatalf("expected dto binded string, got %#v", dto["binded"])
	}
	if binded != "1" {
		t.Fatalf("expected dto binded=1, got %q", binded)
	}
}

func TestToDTO_BindedPropertyCannotOverrideBoundState(t *testing.T) {
	it := &Item{
		ID:         780,
		TemplateID: 2004,
		ItemType:   ItemTypeEquipment,
		SlotType:   SlotTypeBag,
		SlotIndex:  8,
		StackCount: 1,
		IsBound:    true,
		Properties: map[string]interface{}{
			"binded": "0",
		},
	}

	dto := it.ToDTO()

	binded, ok := dto["binded"].(string)
	if !ok {
		t.Fatalf("expected dto binded string, got %#v", dto["binded"])
	}
	if binded != "1" {
		t.Fatalf("expected dto binded=1, got %q", binded)
	}
}

func TestToDTO_ColorAloneGivesNoPrefix(t *testing.T) {
	it := &Item{ItemType: ItemTypeEquipment, ColorCode: 4, Properties: map[string]interface{}{"preNameType": 0}}

	if got := it.ToDTO()["preNameType"]; got != 0 {
		t.Fatalf("expected no prefix, got %#v", got)
	}
}

func TestEquipmentName_PrefixOnlyWhereTheOriginalHasOne(t *testing.T) {
	cases := []struct {
		name        string
		color, kind int
		want        string
	}{
		{"weapon", -1, 1, "Trác Việt Kiếm Sắt"},
		{"wing", -1, 13, "Trác Việt Kiếm Sắt"},
		{"template with its own colour", 2, 11, "Kiếm Sắt"},
		{"artifact", -1, 8, "Kiếm Sắt"},
		{"mount", -1, 10, "Kiếm Sắt"},
	}
	for _, tc := range cases {
		if got := EquipmentName("Kiếm Sắt", tc.color, tc.kind, 5); got != tc.want {
			t.Errorf("%s: got %q, want %q", tc.name, got, tc.want)
		}
	}
}

func TestEquipmentColorCodeFromQuality_FiveQualitiesForEachColor(t *testing.T) {
	for quality, want := range map[int]int{0: 0, 1: 2, 5: 2, 6: 3, 10: 3, 11: 4, 15: 4, 16: 5, 20: 5} {
		if got := EquipmentColorCodeFromQuality(quality); got != want {
			t.Errorf("quality %d: colour code %d, want %d", quality, got, want)
		}
	}
	for quality := 1; quality <= BestQuality; quality++ {
		if got := EquipmentQualityFromColorCode(EquipmentColorCodeFromQuality(quality), EquipmentPrefixTypeFromQuality(quality)); got != quality {
			t.Errorf("quality %d comes back as %d", quality, got)
		}
	}
}

func TestPopupNoticeColor_UsesDisplayColorForEquipment(t *testing.T) {
	if got := PopupNoticeColor(ItemTypeEquipment, 3); got != 2 {
		t.Fatalf("expected equipment popup color 2 for colorCode 3, got %d", got)
	}
	if got := PopupNoticeColor(ItemTypeConsumable, 3); got != 3 {
		t.Fatalf("expected consumable popup color 3, got %d", got)
	}
}
