// One-time codes sent by SMS. A request keeps only a hash of its code, lives for codeTTL, allows
// maxCodeTries wrong codes and works once. Sending is limited per phone and per address.
package account

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"math/big"
	"time"

	"github.com/google/uuid"
)

const (
	codeTTL          = 5 * time.Minute
	maxCodeTries     = 5
	codeSpace        = 1_000_000
	phoneShortWindow = 10 * time.Minute
	phoneShortLimit  = 3
	phoneDayWindow   = 24 * time.Hour
	phoneDayLimit    = 10
	addressWindow    = time.Hour
	addressLimit     = 20
)

type purpose string

const (
	purposeRegister purpose = "register"
	purposeReset    purpose = "reset"
)

type SMSSender interface {
	Send(ctx context.Context, phone, text string) error
}

type ExpiringStore interface {
	Put(ctx context.Context, key string, value []byte, ttl time.Duration) error
	Read(ctx context.Context, key string) ([]byte, bool, error)
	Take(ctx context.Context, key string) (bool, error)
	IncrementInWindow(ctx context.Context, key string, ttl time.Duration) (int64, error)
}

type pendingRequest struct {
	Purpose      purpose   `json:"purpose"`
	Username     string    `json:"username"`
	PasswordHash string    `json:"passwordHash,omitempty"`
	Email        string    `json:"email,omitempty"`
	AccountID    uuid.UUID `json:"accountId"`
	Sealed       []byte    `json:"sealed,omitempty"`
	PhoneKey     string    `json:"phoneKey,omitempty"`
	ByGuardian   bool      `json:"byGuardian,omitempty"`
	CodeHash     string    `json:"codeHash"`
}

func pendingKey(token string) string { return "account:pending:" + hashText(token) }

func hashText(text string) string {
	sum := sha256.Sum256([]byte(text))
	return hex.EncodeToString(sum[:])
}

func randomToken() (string, error) {
	raw := make([]byte, 32)
	if _, err := rand.Read(raw); err != nil {
		return "", err
	}
	return hex.EncodeToString(raw), nil
}

func randomCode() (string, error) {
	number, err := rand.Int(rand.Reader, big.NewInt(codeSpace))
	if err != nil {
		return "", err
	}
	return fmt.Sprintf("%06d", number.Int64()), nil
}

func (s *Service) allowSending(ctx context.Context, phone, ip string) error {
	limits := []struct {
		key    string
		window time.Duration
		max    int64
	}{
		{"account:sms:address:" + ip, addressWindow, addressLimit},
		{"account:sms:short:" + s.vault.PhoneKey(phone), phoneShortWindow, phoneShortLimit},
		{"account:sms:day:" + s.vault.PhoneKey(phone), phoneDayWindow, phoneDayLimit},
	}
	for _, limit := range limits {
		count, err := s.store.IncrementInWindow(ctx, limit.key, limit.window)
		if err != nil {
			return err
		}
		if count > limit.max {
			return ErrTooManyCodes
		}
	}
	return nil
}

func (s *Service) openRequest(ctx context.Context, request pendingRequest, sendTo string) (string, error) {
	token, err := randomToken()
	if err != nil {
		return "", err
	}
	code, err := randomCode()
	if err != nil {
		return "", err
	}
	request.CodeHash = hashText(token + code)
	payload, err := json.Marshal(request)
	if err != nil {
		return "", err
	}
	if err := s.store.Put(ctx, pendingKey(token), payload, codeTTL); err != nil {
		return "", err
	}
	if sendTo == "" {
		return token, nil
	}
	text := fmt.Sprintf("Ma xac nhan cua ban la %s, co hieu luc %d phut. Khong dua ma nay cho bat ky ai.", code, int(codeTTL.Minutes()))
	if err := s.sms.Send(ctx, sendTo, text); err != nil {
		return "", fmt.Errorf("send code: %w", err)
	}
	return token, nil
}

func (s *Service) redeem(ctx context.Context, want purpose, token, code string) (pendingRequest, error) {
	var request pendingRequest
	key := pendingKey(token)
	payload, found, err := s.store.Read(ctx, key)
	if err != nil {
		return request, err
	}
	if !found {
		return request, ErrCode
	}
	tries, err := s.store.IncrementInWindow(ctx, key+":tries", codeTTL)
	if err != nil {
		return request, err
	}
	if tries > maxCodeTries {
		return request, ErrCode
	}
	if err := json.Unmarshal(payload, &request); err != nil {
		return request, err
	}
	matches := subtle.ConstantTimeCompare([]byte(request.CodeHash), []byte(hashText(token+code))) == 1
	if !matches || request.Purpose != want {
		return pendingRequest{}, ErrCode
	}
	taken, err := s.store.Take(ctx, key)
	if err != nil {
		return pendingRequest{}, err
	}
	if !taken {
		return pendingRequest{}, ErrCode
	}
	return request, nil
}
