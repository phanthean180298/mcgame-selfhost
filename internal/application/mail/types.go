// Mail types and the limits of the mailbox. The client shows an unread mail for 30 days and a read
// one for 10 more days (GamePredef.MAILDATE), so the server keeps the same periods.
package mail

import (
	"context"
	"errors"
	"time"

	"mcgame-server/internal/domain/grant"
	"mcgame-server/internal/domain/item"
)

const (
	UnreadDays      = 30
	ReadDays        = 10
	MailboxLimit    = 100
	DailySendLimit  = 50
	MaxListed       = 200
	MaxSubjectRunes = 50
	MaxTextRunes    = 500
)

var (
	ErrNoRecipient  = errors.New("no player has this name")
	ErrMailboxFull  = errors.New("the mailbox of the recipient is full")
	ErrSelf         = errors.New("a player cannot mail themself")
	ErrBlocked      = errors.New("the recipient blocked the sender")
	ErrDailyLimit   = errors.New("too many mails today")
	ErrInvalidText  = errors.New("the subject or text is empty or too long")
	ErrGone         = errors.New("the mail does not exist any more")
	ErrClaimed      = errors.New("the mail was already claimed")
	ErrInvalidGift  = errors.New("the gift is not valid")
	ErrNoRecipients = errors.New("no recipient was given")
	ErrNothingSent  = errors.New("the mail asks for a payment but carries nothing")
	ErrPayment      = errors.New("the payment of the mail was not confirmed")
)

type Mail struct {
	ID          int64
	SenderID    int64
	SenderName  string
	RecipientID int64
	Subject     string
	Text        string
	Money       int64
	Gold        int64
	Claimed     bool
	ReadAt      *time.Time
	CreatedAt   time.Time
	TemplateID  int
	ItemType    item.ItemType
	StackCount  int
	IsBound     bool
	CodMoney    int64
	CodGold     int64
	Kept        Kept
}

func (m *Mail) HasGift() bool {
	return !m.Claimed && (m.Money > 0 || m.Gold > 0 || m.TemplateID > 0 || m.Kept.Pet != nil)
}

func (m *Mail) AsksPayment() bool {
	return !m.Claimed && (m.CodMoney > 0 || m.CodGold > 0)
}

type Sent struct {
	MailID        int64
	RecipientID   int64
	RecipientName string
}

type Delivery struct {
	MailID      int64
	RecipientID int64
}

type Campaign struct {
	Reference    string
	Subject      string
	Text         string
	Money        int64
	Gold         int64
	TemplateID   int
	ItemType     item.ItemType
	StackCount   int
	IsBound      bool
	RecipientIDs []int64
	CreatedBy    string
}

type Store interface {
	List(ctx context.Context, recipientID, mailID int64, limit int) ([]*Mail, error)
	SendPlayer(ctx context.Context, senderID int64, recipient, subject, text string) (*Sent, error)
	MarkRead(ctx context.Context, mailID, recipientID int64) (time.Time, error)
	SendParcel(ctx context.Context, senderID int64, recipient, subject, text string, parcel Parcel, taken grant.Taken) (*Sent, error)
	Delete(ctx context.Context, mailIDs []int64, recipientID int64) (deleted []int64, returned []Delivery, err error)
	Claim(ctx context.Context, mail *Mail, items []*item.Item) (payment *Delivery, err error)
	ReturnExpired(ctx context.Context, limit int) ([]Delivery, error)
	CreateCampaign(ctx context.Context, campaign Campaign) (id int64, created bool, err error)
	DeliverCampaign(ctx context.Context, campaignID int64, limit int) (delivered []Delivery, finished bool, err error)
	UnfinishedCampaigns(ctx context.Context) ([]int64, error)
}

type Granter interface {
	Grant(ctx context.Context, assets grant.Assets, store grant.StoreFunc) (*grant.Outcome, error)
}

type ItemBuilder interface {
	BuildGrantItems(templateID int, itemType item.ItemType, count int, isBound bool) ([]*item.Item, error)
	OnItemsGranted(ctx context.Context, charID int64, items []*item.Item)
}

type Notifier interface {
	IsOnline(characterID int64) bool
	NotifyMail(mail *Mail)
}
