// A fight between two teams of pets that nobody steers, and the film of it for watching it again.
// The first team stands on the lower side of the stage. The film is what the fight stage of the client
// plays: the opening with everybody in place, and the steps of all rounds with the end mark.
package petarena

import "mcgame-server/internal/domain/pet"

type TeamResult int

const (
	TeamNotOver TeamResult = iota
	TeamWon
	TeamLost
)

const MatchRounds = 24

type Member struct {
	Pet    *pet.Pet
	Place  int
	Orders []Order
}

type Film struct {
	Opening map[string]interface{} `json:"opening"`
	Steps   []interface{}          `json:"steps"`
}

type Match struct {
	Result TeamResult
	Rounds int
	Film   *Film
}

type Stage interface {
	PlayPets(home, away []Member) (Match, error)
}
