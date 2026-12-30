// Open-sourced by BaoLT

// Rules of refining sub magic weapons. A roll costs one stone per opened line
// and one more per locked line, as the panel counts it; the VIP roll makes ten
// at once. A true lock means the line stays (or is not opened yet). The odds of
// the four colors are an estimate, the client only knows the value ranges.
package magicweapon

import (
	"errors"
	"math"
	"math/rand"

	domainchar "mcgame-server/internal/domain/character"
	domainitem "mcgame-server/internal/domain/item"
	domainmw "mcgame-server/internal/domain/magicweapon"
	"mcgame-server/internal/gamedata/models"
)

const vipRolls = 10

var (
	errNotRefinable    = errors.New("Chỉ có thần khí phụ khóa phẩm chất xanh lam mới có thể tẩy luyện")
	errNothingToRefine = errors.New("Không có thuộc tính để tẩy luyện")
	errNoRefineStones  = errors.New("Không đủ Đá Tẩy Luyện")
	errVipOnly         = errors.New("Chỉ có VIP mới sử dụng được chức năng Tẩy Luyện Hàng Loạt")
	errNoGold          = errors.New("Không đủ vàng")
	errNotWeapon       = errors.New("Không tồn tại thần khí này")
	errNotResettable   = errors.New("Thần khí chính phải khóa và đạt cấp 5 mới khôi phục được thuộc tính")
	errNoGrowingSkill  = errors.New("Vui lòng chọn kỹ năng thần khí cần thiết lập lại!")
	errNoStones        = errors.New("Không đủ nguyên liệu")
	errNoSpirit        = errors.New("Điểm thần tu không đủ！")
)

func refinable(it *domainitem.Item, tpl *models.EquiptTemplateTemplate) bool {
	return domainmw.IsSubTemplate(tpl) && it.IsBound && int(tpl.Color) == domainmw.RefineColor
}

func refineStones(current *domainmw.SubFlag, locks [3]bool) int {
	opened, locked := 0, 0
	for i, lock := range locks {
		if current.Get(i) == nil {
			continue
		}
		opened++
		if lock {
			locked++
		}
	}
	if opened == locked {
		return 0
	}
	return opened + locked
}

func rollLines(current *domainmw.SubFlag, locks [3]bool) *domainmw.SubFlag {
	rolled := &domainmw.SubFlag{}
	for i, lock := range locks {
		line := current.Get(i)
		if line == nil {
			continue
		}
		if !lock {
			line = randomSucceedSlot()
		}
		rolled.Set(i, &domainmw.SuccinctSlot{PropType: line.PropType, PropVal: line.PropVal})
	}
	return rolled
}

func randomSucceedSlot() *domainmw.SuccinctSlot {
	types := ActivatePropTypes()
	propType := types[rand.Intn(len(types))]
	return &domainmw.SuccinctSlot{PropType: propType, PropVal: rollLineValue(activateMWPro[propType], rand.Intn(100), rand.Float64())}
}

func rollLineValue(r ActivateMWProRange, percent int, part float64) float64 {
	bounds := [5]float64{r.ValMin, r.Top0, r.Top1, r.Top2, r.Top3}
	color, odds := 0, lineColorRates.Row(0)
	for color < 3 && percent >= odds.Int(lineColorKeys[color]) {
		percent -= odds.Int(lineColorKeys[color])
		color++
	}
	if color == 3 {
		return r.ValMax
	}
	step := 1.0
	if r.ValMax < 10 {
		step = 10
	}
	low, high := bounds[color], bounds[color+1]
	if color > 0 {
		low += 1 / step
	}
	value := low + part*(high-low)
	return math.Min(math.Round(value*step)/step, high)
}

func fullLines(lines *domainmw.SubFlag) int {
	full := 0
	for i := range 3 {
		if line := lines.Get(i); line != nil && line.PropVal >= activateMWPro[line.PropType].ValMax {
			full++
		}
	}
	return full
}

func payGold(char *domainchar.Character, cost int64) bool {
	purse := &char.GoldBind
	if char.SelectedGoldType == 4 {
		purse = &char.Gold
	}
	if *purse < cost {
		return false
	}
	*purse -= cost
	return true
}
