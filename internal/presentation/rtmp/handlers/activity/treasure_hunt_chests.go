// Open-sourced by BaoLT

// What the chests of the Secret Realm board give, from the hints on the board (TBL_MEVENT_TYPE 4 to 6).
// Small: 100 oracle crystals or a material of level 4. Middle: 100 oracle crystals, a material of level 5 or
// the spirit armour stone. Large: many oracle crystals or a high marrow pill. The odds are not in the client
// data, so each line of a hint is equally likely. The hint of the large chest also names fine gems without
// saying which: they are left out. A level of a material is its colour, counted from 0. The crystals are
// booked at once; the panel gets the item that stands for them, because it only knows items by number.
// Materials that find no room in the bag become 100 crystals.
package activity

import (
	"errors"
	"math/rand/v2"

	"mcgame-server/internal/application/treasurehunt"
	domainchar "mcgame-server/internal/domain/character"
	domainitem "mcgame-server/internal/domain/item"
	"mcgame-server/internal/infrastructure/rtmp"
	pkgerrors "mcgame-server/pkg/errors"
)

type huntPrize struct {
	items    []int
	color    int
	crystals int
}

var (
	huntMaterials    = []int{7, 18, 22, 25, 27, 28}
	huntHighPills    = []int{1652, 1653, 1654, 1655, 1656}
	huntFewCrystals  = huntPrize{items: []int{5298}, crystals: 100}
	huntManyCrystals = huntPrize{items: []int{5300}, crystals: 300}
)

var huntChests = map[int][]huntPrize{
	treasurehunt.KindSmall:  {huntFewCrystals, {items: huntMaterials, color: 3}},
	treasurehunt.KindMiddle: {huntFewCrystals, {items: huntMaterials, color: 4}, {items: []int{2335}}},
	treasurehunt.KindLarge:  {huntManyCrystals, {items: huntHighPills}},
}

func (h *Handler) openHuntChest(ctx *rtmp.RPCContext, character *domainchar.Character, kind int) (int, error) {
	lines := huntChests[kind]
	prize := lines[rand.IntN(len(lines))]
	itemID := prize.items[rand.IntN(len(prize.items))]
	if prize.crystals > 0 {
		return itemID, h.addHuntCrystals(ctx, character, prize.crystals)
	}
	if prize.color == 0 {
		h.giveGameItem(ctx, character.ID, itemID, 1)
		return itemID, nil
	}
	added, err := h.itemService.AddItemWithBindAndColor(ctx.Context, character.ID, itemID, domainitem.ItemTypeConsumable, 1, true, prize.color)
	if errors.Is(err, pkgerrors.ErrInventoryFull) {
		return huntFewCrystals.items[0], h.addHuntCrystals(ctx, character, huntFewCrystals.crystals)
	}
	if err != nil {
		return 0, err
	}
	h.sendPMGrantedItemCallbacks(ctx, character.ID, added, "")
	return itemID, nil
}

func (h *Handler) addHuntCrystals(ctx *rtmp.RPCContext, character *domainchar.Character, count int) error {
	if err := character.AddCurrency(domainchar.CurrencyRealSoulCrystal, count); err != nil {
		return err
	}
	if err := h.characterRepo.Update(ctx.Context, character); err != nil {
		return err
	}
	return ctx.Connection.SendCallback("onUPP", map[string]interface{}{"realSoulCrystal": character.RealSoulCrystal})
}
