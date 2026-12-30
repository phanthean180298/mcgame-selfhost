// One deal with a secret merchant, as the database keeps it.
package merchants

import "errors"

var ErrFound = errors.New("someone already dealt with this merchant")

type Find struct {
	Reference   string
	CharacterID int64
	NPCID       int
	Choice      string
	Gold        int64
}
