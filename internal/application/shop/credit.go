// Point shops (TBL_CREDIT): goods taken for one kind of points, some of them only so often a day, week,
// month or for ever. The points of a shop are those the client shows in ViewManager.NPCSHOP_CONFIG. The
// server doesn't keep the points of shops 8 and 9 yet, so they stay closed. Points, goods and the count for
// the limit change in one database function; memory follows.
package shop

import (
	"context"
	"errors"
	"fmt"

	domainchar "mcgame-server/internal/domain/character"
	"mcgame-server/internal/domain/grant"
	domainitem "mcgame-server/internal/domain/item"
)

const MaxCreditAmount = 999

const (
	LimitDay = iota + 1
	LimitWeek
	LimitMonth
	LimitEver
)

var (
	ErrCreditPoints = errors.New("không đủ điểm")
	ErrCreditLimit  = errors.New("lượng đổi đã đạt mức giới hạn")
)

var creditShopPoints = map[int]int{
	1: domainchar.CurrencyWisdomCrystal,
	2: domainchar.CurrencyCouragePoint,
	3: domainchar.CurrencyHeroScore2507,
	4: domainchar.CurrencyAnniversary,
	5: domainchar.CurrencyXmCandy24,
	6: domainchar.CurrencyXcds2403p,
	7: domainchar.CurrencyShowTime2,
}

type CreditPurchase struct {
	CharacterID int64
	CreditID    int
	Quantity    int
	PointType   int
}

type CreditUse struct {
	CreditID  int
	LimitType int
	Used      int64
}

type CreditStore interface {
	BuyCredit(ctx context.Context, purchase CreditPurchase, items []*domainitem.Item) error
	CreditUsed(ctx context.Context, characterID int64) ([]CreditUse, error)
}

type Granter interface {
	Grant(ctx context.Context, assets grant.Assets, store grant.StoreFunc) (*grant.Outcome, error)
}

type ExchangeResult struct {
	LimitType int
	PointKey  string
	Points    int64
	Notice    map[string]interface{}
	Items     []map[string]interface{}
}

func (s *shopService) SetCredit(granter Granter, store CreditStore) {
	s.granter, s.creditStore = granter, store
}

func (s *shopService) ExchangeItem(ctx context.Context, characterID int64, creditID int, amount int) (*ExchangeResult, error) {
	if amount < 1 || amount > MaxCreditAmount {
		return nil, ErrInvalidAmount
	}
	if s.granter == nil || s.creditStore == nil || s.gameDataRec == nil || s.itemService == nil {
		return nil, errors.New("point shops are not set up")
	}
	good := s.gameDataRec.GetCredit(creditID)
	if good == nil || good.IsSell == 0 || good.CNum1 <= 0 || good.CNum2 > 0 {
		return nil, ErrNotForSale
	}
	pointType, known := creditShopPoints[int(good.ShopID)]
	if !known {
		return nil, ErrFeatureClosed
	}
	points, known := domainchar.LookupGameKVAccessor(pointType)
	if !known {
		return nil, fmt.Errorf("point type %d of shop %d is not kept", pointType, int(good.ShopID))
	}
	itemType, noticeType := domainitem.ItemTypeConsumable, 29
	if int(good.Type) == equipment {
		itemType, noticeType = domainitem.ItemTypeEquipment, equipment
	}
	goods, err := s.itemService.BuildGrantItems(int(good.ItemID), itemType, amount, good.Bind == 1)
	if err != nil {
		return nil, fmt.Errorf("%w: credit %d: %w", ErrNotForSale, creditID, err)
	}
	purchase := CreditPurchase{CharacterID: characterID, CreditID: creditID, Quantity: amount, PointType: pointType}
	outcome, err := s.granter.Grant(ctx, grant.Assets{
		CharacterID: characterID, Items: goods, PointType: pointType, PointCost: int64(good.CNum1) * int64(amount),
	}, func(ctx context.Context, placed []*domainitem.Item) error {
		return s.creditStore.BuyCredit(ctx, purchase, placed)
	})
	if err != nil {
		return nil, err
	}
	s.itemService.OnItemsGranted(ctx, characterID, outcome.Items)

	result := &ExchangeResult{LimitType: int(good.LimitType), PointKey: points.Descriptor.ClientKey, Points: outcome.Points}
	for _, it := range outcome.Items {
		result.Items = append(result.Items, s.itemService.BuildClientItemDTO(it))
	}
	result.Notice = map[string]interface{}{"i": int(good.ItemID), "q": amount, "s": "", "c": outcome.Items[0].ColorCode, "t": noticeType}
	return result, nil
}

func (s *shopService) GetUpdateLimit(ctx context.Context, characterID int64) (*UpdateLimitResult, error) {
	if s.creditStore == nil {
		return nil, errors.New("point shops are not set up")
	}
	uses, err := s.creditStore.CreditUsed(ctx, characterID)
	if err != nil {
		return nil, err
	}
	result := &UpdateLimitResult{DayDict: map[string]int{}, WeekDict: map[string]int{}, MonthDict: map[string]int{}, TotalDict: map[string]int{}}
	for _, use := range uses {
		if dict := result.Of(use.LimitType); dict != nil {
			dict[fmt.Sprint(use.CreditID)] = int(use.Used)
		}
	}
	return result, nil
}

func (r *UpdateLimitResult) Of(limitType int) map[string]int {
	switch limitType {
	case LimitDay:
		return r.DayDict
	case LimitWeek:
		return r.WeekDict
	case LimitMonth:
		return r.MonthDict
	case LimitEver:
		return r.TotalDict
	}
	return nil
}
