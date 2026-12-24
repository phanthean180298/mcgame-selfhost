// Open-sourced by BaoLT

// What a win in a palace pays. The items are the rows the original data keeps under "10-<palace>-<level>":
// each row has its own chance, so one win can give several of them. The star points are an estimate.
package starinstance

import (
	"context"
	"errors"
	"fmt"

	"mcgame-server/internal/application/mail"
	domainitem "mcgame-server/internal/domain/item"
	"mcgame-server/internal/gamedata/models"
	pkgerrors "mcgame-server/pkg/errors"

	"github.com/google/uuid"
	"go.uber.org/zap"
)

const (
	ItemTable        = 29
	medalTable       = 98
	boundRow         = 1
	starPntPerLevel  = 10
	prizeMailSubject = "Phần thưởng Tinh Cung"
	prizeMailText    = "Túi đồ của bạn đã đầy nên phần thưởng Tinh Cung được gửi vào thư này."
)

func StarPntForLevel(level int) int {
	return level * starPntPerLevel
}

type Prize struct {
	Table, ID, Count int
	Bound            bool
}

type GivenPrize struct {
	Prize
	Item      *domainitem.Item
	MedalSlot int
	MedalHave int
	Mailed    bool
	Lost      bool
}

type prizePlans interface {
	PlansOf(code string) []*models.PlanTemplate
}

type prizeItems interface {
	AddItemWithBindAndColor(ctx context.Context, charID int64, templateID int, itemType domainitem.ItemType, stackCount int, isBound bool, colorCode int) (*domainitem.Item, error)
	GetBagRemainingSlots(ctx context.Context, charID int64) (int, error)
}

type prizeMedals interface {
	AddMedalToBag(ctx context.Context, charID int64, medalID, count int) (slot, total int, err error)
}

type prizeMail interface {
	SendCampaign(ctx context.Context, campaign mail.Campaign, toEveryone bool) (int64, bool, error)
}

type prizeParts struct {
	plans  prizePlans
	items  prizeItems
	medals prizeMedals
	mail   prizeMail
	roll   func() float64
}

func (s *Service) SetPrizes(plans prizePlans, items prizeItems, medals prizeMedals) {
	s.prizes.plans, s.prizes.items, s.prizes.medals = plans, items, medals
}

func (s *Service) SetPrizeMail(mailer prizeMail) { s.prizes.mail = mailer }

func planCode(sid, level int) string { return fmt.Sprintf("10-%d-%d", sid, level) }

func rollPrizes(rows []*models.PlanTemplate, fights int, roll func() float64) (prizes []Prize, planIDs []int64) {
	place := map[Prize]int{}
	for range fights {
		for _, row := range rows {
			if row.R <= 0 || row.N < 1 || roll() >= row.R {
				continue
			}
			planIDs = append(planIDs, row.ID)
			kind := Prize{Table: int(row.Ti), ID: int(row.Ii), Bound: int(row.B) == boundRow}
			at, known := place[kind]
			if !known {
				at = len(prizes)
				place[kind] = at
				prizes = append(prizes, kind)
			}
			prizes[at].Count += int(row.N)
		}
	}
	return prizes, planIDs
}

func (s *Service) GivePrizes(ctx context.Context, charID int64, sid, level, fights int) ([]GivenPrize, []int64) {
	if s.prizes.plans == nil || s.prizes.items == nil {
		return nil, nil
	}
	prizes, planIDs := rollPrizes(s.prizes.plans.PlansOf(planCode(sid, level)), fights, s.prizes.roll)
	given := make([]GivenPrize, 0, len(prizes))
	for _, prize := range prizes {
		one, err := s.givePrize(ctx, charID, prize)
		if err != nil {
			one.Lost = true
			s.logger.Error("star_instance: prize not given", zap.Int64("char_id", charID), zap.Int("table", prize.Table),
				zap.Int("id", prize.ID), zap.Int("count", prize.Count), zap.Error(err))
		}
		given = append(given, one)
	}
	return given, planIDs
}

func (s *Service) givePrize(ctx context.Context, charID int64, prize Prize) (GivenPrize, error) {
	given := GivenPrize{Prize: prize}
	var err error
	switch prize.Table {
	case medalTable:
		if s.prizes.medals == nil {
			return given, errors.New("medals not configured")
		}
		given.MedalSlot, given.MedalHave, err = s.prizes.medals.AddMedalToBag(ctx, charID, prize.ID, prize.Count)
	case ItemTable:
		given.Item, err = s.prizes.items.AddItemWithBindAndColor(ctx, charID, prize.ID, domainitem.ItemTypeConsumable, prize.Count, prize.Bound, 0)
		if errors.Is(err, pkgerrors.ErrInventoryFull) && s.prizes.mail != nil {
			err = s.mailPrize(ctx, charID, prize)
			given.Mailed = err == nil
		}
	default:
		err = fmt.Errorf("unknown prize table %d", prize.Table)
	}
	return given, err
}

func (s *Service) mailPrize(ctx context.Context, charID int64, prize Prize) error {
	_, _, err := s.prizes.mail.SendCampaign(ctx, mail.Campaign{
		Reference: fmt.Sprintf("palace-%d-%d-%s", charID, prize.ID, uuid.NewString()),
		Subject:   prizeMailSubject, Text: prizeMailText, TemplateID: prize.ID, ItemType: domainitem.ItemTypeConsumable,
		StackCount: prize.Count, IsBound: prize.Bound, RecipientIDs: []int64{charID}, CreatedBy: "server",
	}, false)
	return err
}
