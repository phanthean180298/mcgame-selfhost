// Open-sourced by BaoLT

// Account entity represents a user account with authentication data.
// Supports bcrypt and legacy MD5 password hashing for Flash client compatibility.
// Handles account bans with optional expiration times.
// Password compares use crypto/subtle.ConstantTimeCompare (F1 hardening, 2026-05-03).
// The secondary password starts unset: actions that need it are refused until the player sets one.
// The old default MD5("123456") counts as unset. New ones are stored as bcrypt(MD5).
// Legacy MD5 password rows are migrated to bcrypt(MD5) by auth.Service.Login (F1.5).
package auth

import (
	"crypto/subtle"
	"errors"
	"regexp"
	"strings"
	"time"

	"github.com/google/uuid"
	"golang.org/x/crypto/bcrypt"
)

const legacyDefaultSecondaryMD5 = "e10adc3949ba59abbe56e057f20f883e"

var (
	ErrInvalidSecondaryPassword = errors.New("secondary password must be an MD5 hash")
	ErrWeakSecondaryPassword    = errors.New("secondary password 123456 is not allowed")
)

var md5Shape = regexp.MustCompile(`^[0-9a-f]{32}$`)

func IsBcryptHash(hash string) bool {
	return len(hash) > 4 && hash[0] == '$' && hash[1] == '2'
}

type Account struct {
	ID                uuid.UUID
	Username          string
	PasswordHash      string
	SecondaryPassword string
	Email             string
	VIPLevel          int
	Gold              int
	IsBanned          bool
	BanReason         string
	BanExpiry         *time.Time
	CreatedAt         time.Time
	LastLogin         time.Time
}

func NewAccount(username, password, email string) (*Account, error) {
	hash, err := bcrypt.GenerateFromPassword([]byte(password), bcrypt.DefaultCost)
	if err != nil {
		return nil, err
	}

	now := time.Now()
	return &Account{
		ID:                uuid.New(),
		Username:          username,
		PasswordHash:      string(hash),
		Email:             email,
		VIPLevel:          0,
		Gold:              0,
		IsBanned:          false,
		CreatedAt:         now,
		LastLogin:         now,
	}, nil
}

func NewHashedAccount(username, passwordHash, email string) *Account {
	now := time.Now()
	return &Account{ID: uuid.New(), Username: username, PasswordHash: passwordHash, Email: email, CreatedAt: now, LastLogin: now}
}

func (a *Account) CheckPassword(password string) bool {
	if IsBcryptHash(a.PasswordHash) {
		err := bcrypt.CompareHashAndPassword([]byte(a.PasswordHash), []byte(password))
		return err == nil
	}
	if a.PasswordHash == "" || password == "" {
		return false
	}
	return subtle.ConstantTimeCompare([]byte(a.PasswordHash), []byte(password)) == 1
}

func (a *Account) HasSecondaryPassword() bool {
	return a.SecondaryPassword != "" && !strings.EqualFold(a.SecondaryPassword, legacyDefaultSecondaryMD5)
}

func (a *Account) CheckSecondaryPassword(passwordMD5 string) bool {
	if passwordMD5 == "" || !a.HasSecondaryPassword() {
		return false
	}
	if IsBcryptHash(a.SecondaryPassword) {
		return bcrypt.CompareHashAndPassword([]byte(a.SecondaryPassword), []byte(strings.ToLower(passwordMD5))) == nil
	}
	return subtle.ConstantTimeCompare([]byte(a.SecondaryPassword), []byte(passwordMD5)) == 1
}

func (a *Account) SetPassword(password string) error {
	hash, err := bcrypt.GenerateFromPassword([]byte(password), bcrypt.DefaultCost)
	if err != nil {
		return err
	}
	a.PasswordHash = string(hash)
	return nil
}

func (a *Account) SetSecondaryPassword(passwordMD5 string) error {
	normalized := strings.ToLower(passwordMD5)
	if !md5Shape.MatchString(normalized) {
		return ErrInvalidSecondaryPassword
	}
	if normalized == legacyDefaultSecondaryMD5 {
		return ErrWeakSecondaryPassword
	}
	hash, err := bcrypt.GenerateFromPassword([]byte(normalized), bcrypt.DefaultCost)
	if err != nil {
		return err
	}
	a.SecondaryPassword = string(hash)
	return nil
}

func (a *Account) IsBannedNow() bool {
	if !a.IsBanned {
		return false
	}
	if a.BanExpiry == nil {
		return true
	}
	return time.Now().Before(*a.BanExpiry)
}

func (a *Account) Ban(reason string, duration *time.Duration) {
	a.IsBanned = true
	a.BanReason = reason
	if duration != nil {
		expiry := time.Now().Add(*duration)
		a.BanExpiry = &expiry
	} else {
		a.BanExpiry = nil
	}
}

func (a *Account) Unban() {
	a.IsBanned = false
	a.BanReason = ""
	a.BanExpiry = nil
}
