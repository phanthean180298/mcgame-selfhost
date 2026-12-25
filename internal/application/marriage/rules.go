// Open-sourced by BaoLT

// The rules the original writes in its marriage windows: level 30 on both ways, one million silver for a
// notice, one proposal a day to the same person, five proposals a day, and never to the same sex. The silver
// is taken from the bound purse first. The original checks only the sum, so this order is our choice.
package marriage

import (
	"context"
	"errors"
	"strings"
	"time"
	"unicode/utf8"

	domainchar "mcgame-server/internal/domain/character"
	domainmarriage "mcgame-server/internal/domain/marriage"
)

const (
	minLevel       = 30
	noticeSilver   = 1_000_000
	requestsPerDay = 5
	maxWords       = 200
)

var (
	ErrLevel      = errors.New("marriage: level too low")
	ErrSilver     = errors.New("marriage: not enough silver")
	ErrMarried    = errors.New("marriage: already married")
	ErrTaken      = errors.New("marriage: the other one is married")
	ErrSameSex    = errors.New("marriage: same sex")
	ErrAskedToday = errors.New("marriage: asked this person today")
	ErrAskedMany  = errors.New("marriage: asked five times today")
	ErrWords      = errors.New("marriage: words missing or too long")
)

type Purse struct {
	Money int64
	Bound int64
}

func checkWords(words string) error {
	if strings.TrimSpace(words) == "" || !utf8.ValidString(words) || utf8.RuneCountInString(words) > maxWords {
		return ErrWords
	}
	return nil
}

func checkRequests(requests []*domainmarriage.RequestEntry, from, to int64, now time.Time) error {
	asked := 0
	for _, request := range requests {
		if request.FromID != from || time.UnixMilli(request.AddDate).In(now.Location()).Format(time.DateOnly) != now.Format(time.DateOnly) {
			continue
		}
		if request.ToID == to {
			return ErrAskedToday
		}
		asked++
	}
	if asked >= requestsPerDay {
		return ErrAskedMany
	}
	return nil
}

func (s *Service) payNotice(ctx context.Context, char *domainchar.Character) (giveBack func() error, err error) {
	if char.Money+char.MoneyBind < noticeSilver {
		return nil, ErrSilver
	}
	bound := min(char.MoneyBind, noticeSilver)
	move := func(sign int64) {
		char.MoneyBind += sign * bound
		char.Money += sign * (noticeSilver - bound)
	}
	move(-1)
	if err := s.characterRepo.Update(ctx, char); err != nil {
		move(1)
		return nil, err
	}
	return func() error {
		move(1)
		return s.characterRepo.Update(ctx, char)
	}, nil
}
