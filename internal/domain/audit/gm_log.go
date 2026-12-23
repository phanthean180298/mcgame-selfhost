// Log of what game masters do. An action is recorded before it runs, so a change without a log
// row cannot happen; Finish adds the outcome afterwards.
package audit

import (
	"context"
	"encoding/json"
)

const (
	SourceDashboard = "dashboard"
	SourceGameChat  = "game_chat"
)

type GMAction struct {
	Actor    string
	Source   string
	Action   string
	TargetID int64
	Payload  json.RawMessage
	Reason   string
}

type GMLog interface {
	Begin(ctx context.Context, action GMAction) (int64, error)
	Finish(ctx context.Context, id int64, succeeded bool) error
}

func (a GMAction) LedgerReason() string {
	return "gm:" + a.Actor + ":" + a.Action
}
