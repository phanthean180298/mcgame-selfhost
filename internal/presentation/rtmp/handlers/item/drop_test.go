// Common things are thrown away without the second password, precious ones only with the right one.
package item

import (
	"testing"

	domainchar "mcgame-server/internal/domain/character"
	domainitem "mcgame-server/internal/domain/item"
	"mcgame-server/internal/gamedata/models"
)

func TestDropAsksForThePasswordOnlyForPreciousThings(t *testing.T) {
	cases := map[string]struct {
		template, itemColor float64
		isEquipment         bool
		password            []interface{}
		want                bool
	}{
		"blue without password":                  {template: 2, want: true},
		"purple without password":                {template: 3, want: false},
		"purple with a wrong password":           {template: 3, password: []interface{}{"00000000000000000000000000000000"}, want: false},
		"purple with the right password":         {template: 3, password: []interface{}{testSecondaryPasswordMD5}, want: true},
		"common with a wrong password":           {template: 1, password: []interface{}{"00000000000000000000000000000000"}, want: false},
		"gear that has its own colour, plain":    {template: -1, itemColor: 1, isEquipment: true, want: true},
		"gear that has its own colour, purple":   {template: -1, itemColor: 3, isEquipment: true, want: false},
		"gear of its own colour with a password": {template: -1, itemColor: 4, isEquipment: true, password: []interface{}{testSecondaryPasswordMD5}, want: true},
	}
	for name, tc := range cases {
		t.Run(name, func(t *testing.T) {
			it := &domainitem.Item{ID: 101, CharacterID: 1, TemplateID: 1, ItemType: domainitem.ItemTypeConsumable, SlotType: domainitem.SlotTypeBag, SlotIndex: 1, StackCount: 1}
			if tc.isEquipment {
				it.TemplateID, it.ItemType = 2001, domainitem.ItemTypeEquipment
				it.ColorCode = domainitem.EquipmentColorCodeFromDisplayColor(int(tc.itemColor))
			}
			handler, ctx := buildItemTestHandler(t, &domainchar.Character{ID: 1, Name: "tester", Level: 1}, it)
			if !tc.isEquipment {
				loadItemHandlerGiftTemplate(t, handler, models.ItemTemplateTemplate{ID: 1, Color: tc.template})
			}
			resp, err := handler.DropItem(ctx, append([]interface{}{float64(101)}, tc.password...))
			if err != nil {
				t.Fatalf("drop: %v", err)
			}
			result, _ := resp.(map[string]interface{})
			if done, _ := result["success"].(bool); done != tc.want {
				t.Fatalf("dropped = %v, want %v (%#v)", done, tc.want, resp)
			}
			if _, err := handler.itemService.GetItemByID(ctx.Context, 1, 101); (err != nil) != tc.want {
				t.Fatalf("item gone = %v, want %v", err != nil, tc.want)
			}
		})
	}
}
