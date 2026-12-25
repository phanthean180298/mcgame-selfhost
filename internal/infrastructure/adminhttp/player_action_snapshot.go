// Going back to an older copy of a character: one item, or everything. The player must be out of
// the game and cannot sign in while it runs. Items and money the player gave to others since the
// copy do not come back; the database refuses or holds them back.
package adminhttp

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"

	"mcgame-server/internal/domain/character"
	"mcgame-server/internal/infrastructure/cache"
)

type SnapshotStore interface {
	Restore(ctx context.Context, snapshotID, characterID int64) error
	RestoreItem(ctx context.Context, snapshotID, characterID, itemID int64) (int64, error)
}

type PlayerKeeper interface {
	RunWhileOut(ctx context.Context, charID int64, work func(ctx context.Context) error) error
}

type snapshotPayload struct {
	SnapshotID int64 `json:"snapshotId"`
	ItemID     int64 `json:"itemId"`
}

func (s *Server) SetSnapshotTools(store SnapshotStore, keeper PlayerKeeper) {
	s.snapshots = store
	s.playerKeeper = keeper
}

func (s *Server) executeRestoreSnapshot(w http.ResponseWriter, ctx context.Context, char *character.Character, raw json.RawMessage, oneItem bool) {
	var payload snapshotPayload
	if err := json.Unmarshal(raw, &payload); err != nil || payload.SnapshotID <= 0 || (oneItem && payload.ItemID <= 0) {
		s.writeJSON(w, http.StatusBadRequest, adminErrorResponse{OK: false, Message: "snapshotId and, for one item, itemId must be greater than 0"})
		return
	}
	if s.snapshots == nil || s.playerKeeper == nil {
		s.writeJSON(w, http.StatusServiceUnavailable, adminErrorResponse{OK: false, Message: "copies are not available"})
		return
	}

	action, status := "restore_snapshot", "the character is back to the copy"
	work := func(ctx context.Context) error { return s.snapshots.Restore(ctx, payload.SnapshotID, char.ID) }
	if oneItem {
		action, status = "restore_snapshot_item", "item is back in the bag"
		work = func(ctx context.Context) error {
			_, err := s.snapshots.RestoreItem(ctx, payload.SnapshotID, char.ID, payload.ItemID)
			return err
		}
	}

	var err error = cache.ErrPlayerInGame
	if s.getConnection(char.ID) == nil {
		err = s.playerKeeper.RunWhileOut(ctx, char.ID, work)
	}
	switch {
	case errors.Is(err, cache.ErrPlayerInGame):
		s.writeJSON(w, http.StatusConflict, adminErrorResponse{OK: false, Message: "the player must leave the game first"})
	case errors.Is(err, ErrRestoreRefused):
		s.writeJSON(w, http.StatusConflict, adminErrorResponse{OK: false, Message: err.Error()})
	case err != nil:
		s.failAction(w, action, char.ID, err)
	default:
		s.writeJSON(w, http.StatusOK, adminActionResponse{OK: true, Action: action, TargetID: char.ID, StatusMessage: status})
	}
}
