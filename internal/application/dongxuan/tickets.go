// A paid sign-up is kept in the character's activity state, so a restart of the server does not lose it.
package dongxuan

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"

	"mcgame-server/internal/domain/activity"
)

const (
	ticketKey   = "dongxuan"
	ticketTries = 5
)

var errTicketBusy = errors.New("sign-up keeps changing")

type Tickets struct{ states activity.States }

func NewTickets(states activity.States) *Tickets { return &Tickets{states: states} }

type ticket struct {
	Date string `json:"date"`
	Side int    `json:"side"`
}

func (t *Tickets) Keep(ctx context.Context, characterID int64, day string, joined int) error {
	next, err := json.Marshal(ticket{Date: day, Side: joined})
	if err != nil {
		return err
	}
	for range ticketTries {
		version, _, err := t.states.Get(ctx, characterID, ticketKey)
		if err != nil {
			return fmt.Errorf("load arena sign-up: %w", err)
		}
		saved, err := t.states.Save(ctx, characterID, ticketKey, version, next)
		if err != nil {
			return fmt.Errorf("save arena sign-up: %w", err)
		}
		if saved {
			return nil
		}
	}
	return errTicketBusy
}

func (t *Tickets) SideOn(ctx context.Context, characterID int64, day string) (int, error) {
	_, raw, err := t.states.Get(ctx, characterID, ticketKey)
	if err != nil || len(raw) == 0 {
		return 0, err
	}
	var kept ticket
	if err := json.Unmarshal(raw, &kept); err != nil {
		return 0, fmt.Errorf("read arena sign-up: %w", err)
	}
	if kept.Date != day {
		return 0, nil
	}
	return kept.Side, nil
}
