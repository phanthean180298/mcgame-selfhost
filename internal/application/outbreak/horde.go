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
	"time"

	"mcgame-server/internal/domain/activity"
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

	hordeIDs     = 860000
	hordeKey     = "horde"
	hordeTries   = 5
	weekdayWins  = 3
	weekendWins  = 6
	soldierMoney = 0.3
	soldierExp   = 1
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

func HordePrizeOf(npc int, gift bool, random func(int) int) HordePrize {
	prize := HordePrize{Exp: soldierExp, Money: soldierMoney, Items: map[int]int{ElementFruit: 1}}
	luck := random(100) + 1
	switch npc {
	case Soldier:
		if luck <= 30 {
			prize.Items[EnergyFruit] = 1
		}
	case Veteran:
		prize.Items[EnergyFruit] = 1
		if luck < 30 {
			prize.Medal = 100
		}
	case Elite:
		prize.Items[ElementFruit], prize.Items[EnergyFruit], prize.Medal = 2, 2, 405
		if luck >= 50 {
			prize.Items[EnergyFruit] = 1
		}
		if gift {
			prize.Items[EliteGift] = 1
		}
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
