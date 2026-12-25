// Donate and coin belong to an account. Coin is exchanged for gold, donate buys goods in its own shop,
// and the total of exchanged coin opens milestone gifts. Every change is one database function.
// A request id sent by the client makes a repeated call harmless: the first one counts, the rest change nothing.
package donate

import (
	"context"
	"errors"
	"time"

	"mcgame-server/internal/application/mail"
	"mcgame-server/internal/domain/grant"
	"mcgame-server/internal/domain/item"
)

const (
	MaxExchange   = 1_000_000
	MaxQuantity   = 99
	HistoryLimit  = 50
	minRequest    = 8
	maxRequest    = 64
	maxGiftStacks = 20
)

var (
	ErrOff        = errors.New("donate is switched off")
	ErrInvalid    = errors.New("the request is not valid")
	ErrNotEnough  = errors.New("the balance is too low")
	ErrRepeated   = errors.New("the request was already carried out")
	ErrClosed     = errors.New("not open")
	ErrChanged    = errors.New("the good has changed")
	ErrLimit      = errors.New("the account bought as many as it may")
	ErrNotReached = errors.New("the milestone is not reached")
	ErrClaimed    = errors.New("the account already has this milestone gift")
	ErrBadGift    = errors.New("the server cannot give this item")
)

type GiftItem struct {
	ID    int           `json:"id"`
	Type  item.ItemType `json:"type"`
	Count int           `json:"count"`
	Bound bool          `json:"bound"`
}

type Milestone struct {
	ID      int64      `json:"id"`
	Coin    int64      `json:"coin"`
	Name    string     `json:"name"`
	Money   int64      `json:"money"`
	Gold    int64      `json:"gold"`
	Items   []GiftItem `json:"items"`
	Claimed bool       `json:"claimed"`
}

type Good struct {
	ID         int64         `json:"id"`
	TemplateID int           `json:"templateId"`
	ItemType   item.ItemType `json:"itemType"`
	Count      int           `json:"count"`
	Bound      bool          `json:"bound"`
	Price      int64         `json:"price"`
	Limit      int           `json:"limit"`
	Bought     int           `json:"bought"`
	EndsAt     *time.Time    `json:"endsAt"`
}

type State struct {
	Enabled     bool        `json:"enabled"`
	GoldPerCoin int64       `json:"goldPerCoin"`
	Donate      int64       `json:"donate"`
	Coin        int64       `json:"coin"`
	Exchanged   int64       `json:"exchanged"`
	Milestones  []Milestone `json:"milestones"`
	Goods       []Good      `json:"goods"`
}

type Entry struct {
	Asset     string
	Amount    int64
	Balance   int64
	Reason    string
	CreatedAt time.Time
}

type Purchase struct {
	CharacterID int64
	GoodID      int64
	Quantity    int
	Price       int64
	Request     string
}

type Store interface {
	State(ctx context.Context, characterID int64) (*State, error)
	History(ctx context.Context, characterID int64, limit int) ([]Entry, error)
	Exchange(ctx context.Context, characterID, coin, gold int64, request string) error
	Buy(ctx context.Context, purchase Purchase, items []*item.Item) error
	ClaimMilestone(ctx context.Context, characterID, milestoneID int64) (mailIDs []int64, err error)
}

type Granter interface {
	Grant(ctx context.Context, assets grant.Assets, store grant.StoreFunc) (*grant.Outcome, error)
}

type ItemBuilder interface {
	BuildGrantItems(templateID int, itemType item.ItemType, count int, isBound bool) ([]*item.Item, error)
	OnItemsGranted(ctx context.Context, charID int64, items []*item.Item)
}

type Mailer interface {
	Announce(ctx context.Context, delivery mail.Delivery)
}
