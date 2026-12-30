// "Ma Binh Giáng Thế": demon soldiers stand on map 71 all day for players of level 120 or more (activity table of the
// client). The scripts of npc 1886, 1887 and 1987 set the prizes and how many wins a day pay: 3, or 6 on Saturday and
// Sunday, and 1, 2 or 3 more from VIP 3, 6 and 9. The scripts also pay rebirth experience from a table that is not in
// the client or the data, so none is paid. How many soldiers stand there and who fights beside them are set here.
package outbreak

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"slices"
	"time"

	"mcgame-server/internal/domain/activity"
	"mcgame-server/internal/domain/rewardbook"
	"mcgame-server/internal/gamedata/models"
)

const (
	Soldier      = 1886
	Veteran      = 1887
	Elite        = 1987
	HordeMap     = 71
	HordeLevel   = 120
	ElementFruit = 3815
	EnergyFruit  = 5343
	EliteGift    = 5653

	hordeIDs    = 860000
	hordeKey    = "horde"
	hordeTries  = 5
	weekdayWins = 3
	weekendWins = 6
)

var ErrPrizeBusy = errors.New("daily prize count keeps changing")

type HordePrize struct {
	Exp, Money float64
	Items      map[int]int
	Medal      int
}

func NewHorde(spots func(mapID int) [][2]int) *Raid {
	return newRaid(Plan{
		Groups:   []Group{{Soldier, HordeMap, 6}, {Veteran, HordeMap, 3}, {Elite, HordeMap, 1}},
		MinLevel: HordeLevel, FirstID: hordeIDs, OpenAt: func(time.Time) bool { return true },
	}, spots)
}

func IsSoldier(npc int) bool { return npc == Soldier || npc == Veteran || npc == Elite }

var (
	hordeKinds  = []int{Soldier, Veteran, Elite}
	hordeFields = []rewardbook.Field{
		rewardbook.Decimal("exp", "Kinh nghiệm (lần kinh nghiệm cấp)", 0, 100), rewardbook.Decimal("money", "Tiền (lần kinh nghiệm cấp)", 0, 100),
		rewardbook.Medal(), rewardbook.Number("chance", "Khả năng ra ấn chương (%)", 0, 100),
	}
	hordeItemFields = []rewardbook.Field{
		rewardbook.Number("monster", "Quái (1 thường, 2 cao cấp, 3 siêu cấp)", 1, 3), rewardbook.Item(), rewardbook.Count(),
		rewardbook.Number("chance", "Khả năng (%)", 1, 100),
	}
	hordeGiftFields = []rewardbook.Field{rewardbook.Item(), rewardbook.Count(), rewardbook.Number("chance", "Khả năng (%), cả đội cùng có", 0, 100)}

	hordeRewards = rewardbook.New(rewardbook.Table{
		Key: "horde", Group: rewardbook.GroupEvent, Title: "Ma Binh: kinh nghiệm và ấn chương",
		Labels: []string{"Ma Binh", "Ma Binh Cao Cấp", "Ma Binh Siêu Cấp"}, Fields: hordeFields,
		Rows: rewardbook.Rows(hordeFields, []float64{1, 0.3, 0, 0}, []float64{1, 0.3, 100, 29}, []float64{1, 0.3, 405, 100}),
	})
	hordeItems = rewardbook.New(rewardbook.Table{
		Key: "horde_item", Group: rewardbook.GroupEvent, Title: "Ma Binh: vật phẩm",
		Note: "Một lần quay dùng chung cho mọi dòng của một quái, nên dòng khả năng thấp chỉ ra khi các dòng cao hơn đã ra.", Fields: hordeItemFields,
		Rows: rewardbook.Rows(hordeItemFields,
			[]float64{1, ElementFruit, 1, 100}, []float64{1, EnergyFruit, 1, 30},
			[]float64{2, ElementFruit, 1, 100}, []float64{2, EnergyFruit, 1, 100},
			[]float64{3, ElementFruit, 2, 100}, []float64{3, EnergyFruit, 1, 100}, []float64{3, EnergyFruit, 1, 49}),
	})
	hordeGift = rewardbook.New(rewardbook.Table{
		Key: "horde_gift", Group: rewardbook.GroupEvent, Title: "Ma Binh: quà hiếm của Ma Binh Siêu Cấp",
		Labels: []string{"Ma Binh Siêu Cấp"}, Fields: hordeGiftFields, Rows: rewardbook.Rows(hordeGiftFields, []float64{EliteGift, 1, 10}),
	})
)

func HordeGift(random func(int) int) bool { return random(100) < hordeGift.Row(0).Int("chance") }

func HordePrizeOf(npc int, gift bool, random func(int) int) HordePrize {
	at := slices.Index(hordeKinds, npc)
	row := hordeRewards.Row(at)
	prize := HordePrize{Exp: row["exp"], Money: row["money"], Items: map[int]int{}}
	luck := random(100) + 1
	if luck <= row.Int("chance") {
		prize.Medal = row.Int("medal")
	}
	for _, item := range hordeItems.Where("monster", at+1) {
		if luck <= item.Int("chance") {
			prize.Items[item.Int("item")] += item.Int("count")
		}
	}
	if gift && npc == Elite {
		prize.Items[hordeGift.Row(0).Int("item")] += hordeGift.Row(0).Int("count")
	}
	return prize
}

func PaidWins(now time.Time, vip int) int {
	wins := weekdayWins
	if day := now.In(models.GameTimezone).Weekday(); day == time.Saturday || day == time.Sunday {
		wins = weekendWins
	}
	return wins + min(max(vip, 0)/3, 3)
}

type HordeWins struct{ states activity.States }

func NewHordeWins(states activity.States) *HordeWins { return &HordeWins{states: states} }

type winsToday struct {
	Date string `json:"date"`
	Won  int    `json:"won"`
}

func (w *HordeWins) Take(ctx context.Context, characterID int64, now time.Time, vip int) (left int, paid bool, err error) {
	today, limit := now.In(models.GameTimezone).Format(time.DateOnly), PaidWins(now, vip)
	for range hordeTries {
		version, raw, err := w.states.Get(ctx, characterID, hordeKey)
		if err != nil {
			return 0, false, fmt.Errorf("load horde wins: %w", err)
		}
		var state winsToday
		if len(raw) > 0 {
			if err := json.Unmarshal(raw, &state); err != nil {
				return 0, false, fmt.Errorf("read horde wins: %w", err)
			}
		}
		if state.Date != today {
			state = winsToday{Date: today}
		}
		if state.Won >= limit {
			return 0, false, nil
		}
		state.Won++
		next, err := json.Marshal(state)
		if err != nil {
			return 0, false, err
		}
		saved, err := w.states.Save(ctx, characterID, hordeKey, version, next)
		if err != nil {
			return 0, false, fmt.Errorf("save horde wins: %w", err)
		}
		if saved {
			return limit - state.Won, true, nil
		}
	}
	return 0, false, ErrPrizeBusy
}
