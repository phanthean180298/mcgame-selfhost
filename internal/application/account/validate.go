// Input rules for player accounts. The game client sends MD5(password), so that is what gets hashed.
package account

import (
	"crypto/md5"
	"encoding/hex"
	"errors"
	"net/mail"
	"regexp"
	"strings"
	"unicode/utf8"
)

const (
	minPasswordLength = 8
	maxPasswordLength = 64
	maxEmailLength    = 100
)

var (
	ErrUsername     = errors.New("invalid username")
	ErrPassword     = errors.New("invalid password")
	ErrEmail        = errors.New("invalid email")
	ErrPhone        = errors.New("invalid phone number")
	ErrTaken        = errors.New("username or phone already used")
	ErrCode         = errors.New("wrong or expired code")
	ErrConsent      = errors.New("the terms and the privacy policy were not accepted")
	ErrTooManyCodes = errors.New("too many codes requested")
)

var (
	usernameShape = regexp.MustCompile(`^[a-z][a-z0-9_]{3,19}$`)
	phoneShape    = regexp.MustCompile(`^(?:\+?84|0)([35789][0-9]{8})$`)
	phoneNoise    = strings.NewReplacer(" ", "", ".", "", "-", "")
)

func normalizeUsername(raw string) (string, error) {
	username := strings.ToLower(strings.TrimSpace(raw))
	if !usernameShape.MatchString(username) {
		return "", ErrUsername
	}
	return username, nil
}

func normalizePhone(raw string) (string, error) {
	match := phoneShape.FindStringSubmatch(phoneNoise.Replace(strings.TrimSpace(raw)))
	if match == nil {
		return "", ErrPhone
	}
	return "0" + match[1], nil
}

func checkPassword(password, username string) error {
	length := utf8.RuneCountInString(password)
	if length < minPasswordLength || length > maxPasswordLength || strings.EqualFold(password, username) {
		return ErrPassword
	}
	return nil
}

func normalizeEmail(raw string) (string, error) {
	email := strings.TrimSpace(raw)
	if email == "" {
		return "", nil
	}
	parsed, err := mail.ParseAddress(email)
	if err != nil || parsed.Address != email || len(email) > maxEmailLength {
		return "", ErrEmail
	}
	return email, nil
}

func clientPassword(password string) string {
	sum := md5.Sum([]byte(password))
	return hex.EncodeToString(sum[:])
}
