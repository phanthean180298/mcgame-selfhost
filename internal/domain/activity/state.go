// Saved progress of one activity for one character. Version 0 means nothing is saved yet.
// Save succeeds only when the version is still the one that was read, so two calls cannot both spend the same state.
package activity

import "context"

type States interface {
	Get(ctx context.Context, characterID int64, activity string) (version int, state []byte, err error)
	Save(ctx context.Context, characterID int64, activity string, version int, state []byte) (bool, error)
}
