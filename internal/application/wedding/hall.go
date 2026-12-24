// Open-sourced by BaoLT

// Rules of the wedding hall. A married couple books one line and one start time, the wedding is held
// once within the opening time and the hall is then open to guests until it closes. The three prices
// come from the confirm text of the client (299, 399 and 500 vạn silver); the opening time of one hour
// has no source and is listed in docs/memory/night-2026-12-24-estimates.md.
package wedding

import (
	"errors"
	"time"
)

const (
	OpenFor      = time.Hour
	NoticeTime   = 15 * time.Minute
	FlagFree     = 0
	FlagInvited  = 1
	noticeMargin = time.Minute
)

type Tier struct {
	Venue      int
	Name       string
	Silver     int64
	MapID      int
	Invitation int
}

var Tiers = []Tier{
	{Venue: 1, Name: "Lễ Cưới Thông Thường", Silver: 2_990_000, MapID: 64, Invitation: 1691},
	{Venue: 2, Name: "Lễ Cưới Cao Cấp", Silver: 3_990_000, MapID: 63, Invitation: 1692},
	{Venue: 3, Name: "Lễ Cưới Quý Giá", Silver: 5_000_000, MapID: 65, Invitation: 1693},
}

var (
	ErrNotMarried  = errors.New("not married")
	ErrHeld        = errors.New("wedding already held")
	ErrBooked      = errors.New("couple already has a booking")
	ErrNotBooked   = errors.New("couple has no booking")
	ErrTooSoon     = errors.New("start time too soon")
	ErrSlotTaken   = errors.New("hall taken at that time")
	ErrNotOpen     = errors.New("hall not open")
	ErrWrongLine   = errors.New("hall is on another line")
	ErrPartnerAway = errors.New("partner is not on this line")
	ErrSilver      = errors.New("not enough silver")
	ErrInvitation  = errors.New("invitation needed")
	ErrInput       = errors.New("invalid booking")
)

type Hall struct {
	MarriageID int64          `json:"marriageId"`
	CID        int64          `json:"cid"`
	CName      string         `json:"cname"`
	PID        int64          `json:"pid"`
	PName      string         `json:"pname"`
	Line       int            `json:"line"`
	Date       int64          `json:"date"`
	Flag       int            `json:"flag"`
	Venue      int            `json:"venue"`
	Asked      bool           `json:"asked"`
	Rings      map[int64]bool `json:"rings"`
}

func TierOf(venue int) (Tier, bool) {
	for _, tier := range Tiers {
		if tier.Venue == venue {
			return tier, true
		}
	}
	return Tier{}, false
}

func (h Hall) Has(characterID int64) bool { return h.CID == characterID || h.PID == characterID }

func (h Hall) Partner(characterID int64) int64 {
	if h.CID == characterID {
		return h.PID
	}
	return h.CID
}

func (h Hall) Closed(now time.Time) bool {
	return !now.Before(time.UnixMilli(h.Date).Add(OpenFor))
}

func (h Hall) Open(now time.Time) bool {
	return !now.Before(time.UnixMilli(h.Date)) && !h.Closed(now)
}

func (h Hall) withRing(characterID int64) Hall {
	rings := map[int64]bool{characterID: true}
	for id := range h.Rings {
		rings[id] = true
	}
	h.Rings = rings
	return h
}

func startTime(now time.Time, hour, minute int) (time.Time, error) {
	if hour < 0 || hour > 23 || minute < 0 || minute > 59 {
		return time.Time{}, ErrInput
	}
	start := time.Date(now.Year(), now.Month(), now.Day(), hour, minute, 0, 0, now.Location())
	if start.Before(now) {
		start = start.AddDate(0, 0, 1)
	}
	if start.Before(now.Add(NoticeTime - noticeMargin)) {
		return time.Time{}, ErrTooSoon
	}
	return start, nil
}

func slotTaken(halls []Hall, line int, start time.Time) bool {
	for _, hall := range halls {
		gap := time.UnixMilli(hall.Date).Sub(start).Abs()
		if hall.Line == line && gap < OpenFor {
			return true
		}
	}
	return false
}
