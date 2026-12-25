// What food gives a pet for a while. The numbers are the points and percents of the food texts and of the buff rows
// with the same name (target type 2). The rows of the resistances hold no numbers, only the text.
package pet

import (
	"context"
	"time"
)

type FoodBuff struct {
	BuffID      int
	ExpiresAt   *time.Time
	BattlesLeft *int
}

type FoodBuffRepository interface {
	ListFoodBuffs(ctx context.Context, petID int64, now time.Time) ([]FoodBuff, error)
	StartFoodBuff(ctx context.Context, petID int64, buffID int, now time.Time, length time.Duration, battles int) error
	SpendFoodBattle(ctx context.Context, petID int64) error
}

const (
	foodPropHP    = 1
	foodPropHit   = 8
	foodPropDodge = 9
	foodPropSpeed = 11
)

var foodBuffStats = map[int]SkillStatBonuses{
	1784:  {Named: map[string]float64{"finalResiCritical": 9}},
	1785:  {Named: map[string]float64{"finalResiLight": 9}},
	1786:  {Named: map[string]float64{"finalResiDizzy": 9}},
	1787:  {Named: map[string]float64{"finalResiPoison": 9, "finalResiRage": 9}},
	1788:  {Named: map[string]float64{"finalResiConfusion": 9, "finalResiSleep": 9}},
	1790:  {Scaled: map[int]float64{foodPropSpeed: 45}},
	1792:  {Direct: map[int]float64{foodPropHit: 12}},
	1793:  {Direct: map[int]float64{foodPropDodge: 12}},
	1794:  {Named: map[string]float64{"finalResiCritical": 12}},
	1869:  {Scaled: map[int]float64{foodPropSpeed: 35}},
	1871:  {Direct: map[int]float64{foodPropHP: 1750}},
	1872:  {Direct: map[int]float64{foodPropHP: 1000}},
	2376:  {Scaled: map[int]float64{foodPropSpeed: -70}},
	70002: {Scaled: map[int]float64{foodPropSpeed: 100}},
}

func FoodBuffStats(buffID int) (SkillStatBonuses, bool) {
	bonuses, ok := foodBuffStats[buffID]
	return bonuses, ok
}
