// Open-sourced by BaoLT

// SlotPosition is the place in the row of worn things, one less than the position in the template (15 to 20).

package magicweapon

const (
	ItemKind = 8

	ItemTypeMain = 800
	ItemTypeSub  = 801
)

const (
	SlotPositionMain  = 14
	SlotPositionSub1  = 15
	SlotPositionSub2  = 16
	SlotPositionSub3  = 17
	SlotPositionSub4  = 18
	SlotPositionSub5  = 19
	SlotPositionFirst = SlotPositionMain
	SlotPositionLast  = SlotPositionSub5
)

const (
	StoneRepair    = 2330
	StoneSkill     = 2331
	StoneTrans     = 2356
	StoneProp      = 3228
	StoneStageEigh = 4758
	StoneSuccinct  = 3740
)

const (
	UpgradeNumPlayerLevel100 = 16
	StageEightLevel          = 20
	MWResetLevelLimit        = 5
	ResetSpiritualityNeed    = 40000
	ResetStoneNeed           = 5
	ActivateGoldCost         = 20
	RefineStonePrice         = 5
	RefineColor              = 2
	UnlockPlayerLevel        = 50
)

func IsMainPosition(pos int) bool {
	return pos == SlotPositionMain
}

func IsSubPosition(pos int) bool {
	return pos >= SlotPositionSub1 && pos <= SlotPositionSub5
}

func IsAnyMWPosition(pos int) bool {
	return pos >= SlotPositionFirst && pos <= SlotPositionLast
}

func IsMainItemType(t int) bool {
	return t == ItemTypeMain
}

func IsSubItemType(t int) bool {
	return t == ItemTypeSub
}
