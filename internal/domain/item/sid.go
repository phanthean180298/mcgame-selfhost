// The place numbers the client knows, SLOT_SID_* in GamePredef.as, and the way back to a slot type and an index.
// Worn 1 to 22, side bag 80 to 99, chest 301 to 450, pet gear 1001 to 1200, bag 2101 to 2310, quest things 2311 to
// 2340, pet things 2341 to 2370.
// The original has 7 bag pages and 5 chest pages of 30 places. The owner wanted 20 of each (25 December 2026), and the
// numbers after the old ones are taken, so bag pages 8 to 20 are 3001 to 3390 and chest pages 6 to 20 are 4001 to 4450.
package item

const (
	firstBagSID       = 2101
	firstBankSID      = 301
	firstQuestSID     = 2311
	firstPetItemSID   = 2341
	firstPetEquipSID  = 1001
	firstTempSID      = 80
	petEquipSIDs      = 200
	originalBagSlots  = 210
	originalBankSlots = 150
	extraBagSID       = 3001
	extraBankSID      = 4001
	looseBagSID       = 2800
)

func SIDOf(slotType SlotType, index int) int {
	switch slotType {
	case SlotTypeEquipped:
		return 1 + index
	case SlotTypeBag:
		if index >= originalBagSlots {
			return extraBagSID + index - originalBagSlots
		}
		return firstBagSID + index
	case SlotTypeQuestBag:
		return firstQuestSID + index
	case SlotTypePetItemBag:
		return firstPetItemSID + index
	case SlotTypePetEquipped:
		return firstPetEquipSID + index
	case SlotTypeBank:
		if index >= originalBankSlots {
			return extraBankSID + index - originalBankSlots
		}
		return firstBankSID + index
	case SlotTypeTempBag:
		return firstTempSID + index
	default:
		return index
	}
}

func ParseSID(sid int) (SlotType, int) {
	inside := func(first, count int) bool { return sid >= first && sid < first+count }
	switch {
	case inside(1, 22):
		return SlotTypeEquipped, sid - 1
	case inside(firstBagSID, originalBagSlots):
		return SlotTypeBag, sid - firstBagSID
	case inside(firstQuestSID, DefaultQuestBagSlots):
		return SlotTypeQuestBag, sid - firstQuestSID
	case inside(firstPetItemSID, DefaultPetItemBagSlots):
		return SlotTypePetItemBag, sid - firstPetItemSID
	case inside(firstPetEquipSID, petEquipSIDs):
		return SlotTypePetEquipped, sid - firstPetEquipSID
	case inside(firstBankSID, originalBankSlots):
		return SlotTypeBank, sid - firstBankSID
	case inside(firstTempSID, 20):
		return SlotTypeTempBag, sid - firstTempSID
	case inside(100, 200):
		return SlotTypeTempBag, sid
	case inside(extraBagSID, DefaultBagSlots-originalBagSlots):
		return SlotTypeBag, sid - extraBagSID + originalBagSlots
	case inside(extraBankSID, DefaultBankSlots-originalBankSlots):
		return SlotTypeBank, sid - extraBankSID + originalBankSlots
	case sid >= looseBagSID:
		return SlotTypeBag, sid - looseBagSID
	default:
		return SlotTypeBag, sid
	}
}
