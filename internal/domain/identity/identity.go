// Who stands behind an account, as Decree 147/2024 asks: full name, birth date and a Vietnamese phone.
// A player under 16 is registered by a parent or guardian with the guardian's own details; the
// player's birth date is kept beside them, because the play time limit depends on it.
// Ages are counted in Vietnam's calendar.
package identity

import (
	"errors"
	"strings"
	"time"
	"unicode"
	"unicode/utf8"
)

const (
	AdultAge      = 18
	OwnAccountAge = 16
	oldestAge     = 120
	longestName   = 80
	DateLayout    = "2006-01-02"
)

var (
	ErrName        = errors.New("invalid full name")
	ErrBirthDate   = errors.New("invalid birth date")
	ErrGuardian    = errors.New("players under 16 are registered by a parent or guardian")
	ErrGuardianAge = errors.New("the guardian must be an adult")
)

var vietnam = time.FixedZone("ICT", 7*60*60)

type Identity struct {
	FullName        string `json:"fullName"`
	BirthDate       string `json:"birthDate"`
	Phone           string `json:"phone"`
	ByGuardian      bool   `json:"byGuardian"`
	PlayerBirthDate string `json:"playerBirthDate"`
}

func New(fullName, birthDate, phone string, byGuardian bool, playerBirthDate string, now time.Time) (Identity, error) {
	name := strings.Join(strings.Fields(fullName), " ")
	if !isFullName(name) {
		return Identity{}, ErrName
	}
	holder, err := ageOn(birthDate, now)
	if err != nil {
		return Identity{}, err
	}
	if !byGuardian {
		if holder < OwnAccountAge {
			return Identity{}, ErrGuardian
		}
		return Identity{FullName: name, BirthDate: birthDate, Phone: phone, PlayerBirthDate: birthDate}, nil
	}
	if holder < AdultAge {
		return Identity{}, ErrGuardianAge
	}
	if _, err := ageOn(playerBirthDate, now); err != nil {
		return Identity{}, err
	}
	return Identity{FullName: name, BirthDate: birthDate, Phone: phone, ByGuardian: true, PlayerBirthDate: playerBirthDate}, nil
}

func (i Identity) IsMinor(now time.Time) bool {
	age, err := ageOn(i.PlayerBirthDate, now)
	return err != nil || age < AdultAge
}

func isFullName(name string) bool {
	if utf8.RuneCountInString(name) > longestName || !strings.Contains(name, " ") {
		return false
	}
	for _, r := range name {
		if !unicode.IsLetter(r) && !unicode.IsMark(r) && r != ' ' && r != '\'' && r != '-' {
			return false
		}
	}
	return true
}

func ageOn(date string, now time.Time) (int, error) {
	born, err := time.ParseInLocation(DateLayout, date, vietnam)
	if err != nil {
		return 0, ErrBirthDate
	}
	today := now.In(vietnam)
	age := today.Year() - born.Year()
	if today.Month() < born.Month() || (today.Month() == born.Month() && today.Day() < born.Day()) {
		age--
	}
	if born.After(today) || age > oldestAge {
		return 0, ErrBirthDate
	}
	return age, nil
}
