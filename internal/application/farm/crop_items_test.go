// Checks that each crop gives the item with the same name in the original data.
package farm

import "testing"

func TestCropsGiveTheirOwnItem(t *testing.T) {
	want := map[int]int{
		1229: 2481, 1230: 2482, 1231: 2484, 1232: 2486, 1233: 2483, 1234: 2489, 1235: 2487, 1236: 2485,
		1239: 2488, 1240: 2490, 1525: 2613, 1526: 2614, 1527: 2615, 1528: 2616, 1529: 2617,
	}
	service := NewService(nil, nil, nil, nil)
	for cropID, itemID := range want {
		if got := service.crops[cropID].HarvestItemTemplateID; got != itemID {
			t.Errorf("crop %d gives item %d, want %d", cropID, got, itemID)
		}
	}
}
