// Encrypts identities for the database. The key stays outside it (GAME_IDENTITY_KEY), so a stolen
// backup shows no names, birth dates or phone numbers. Each record is bound to its account: copied
// to another account it no longer opens. A phone is also kept as a keyed digest, which is enough to
// refuse a second account and to check a password reset.
package identity

import (
	"crypto/aes"
	"crypto/cipher"
	"crypto/hkdf"
	"crypto/hmac"
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"

	"github.com/google/uuid"
)

const (
	KeyLength   = 32
	sealVersion = 1
)

var (
	ErrKey    = errors.New("the identity key must be 64 hexadecimal characters")
	ErrSealed = errors.New("the identity record cannot be opened with this key")
)

type Vault struct {
	seal     cipher.AEAD
	phoneKey []byte
}

func NewVault(hexKey string) (*Vault, error) {
	key, err := hex.DecodeString(hexKey)
	if err != nil || len(key) != KeyLength {
		return nil, ErrKey
	}
	sealKey, err := hkdf.Key(sha256.New, key, nil, "identity record", KeyLength)
	if err != nil {
		return nil, err
	}
	phoneKey, err := hkdf.Key(sha256.New, key, nil, "phone digest", KeyLength)
	if err != nil {
		return nil, err
	}
	block, err := aes.NewCipher(sealKey)
	if err != nil {
		return nil, err
	}
	seal, err := cipher.NewGCM(block)
	if err != nil {
		return nil, err
	}
	return &Vault{seal: seal, phoneKey: phoneKey}, nil
}

func (v *Vault) Seal(account uuid.UUID, identity Identity) ([]byte, error) {
	plain, err := json.Marshal(identity)
	if err != nil {
		return nil, err
	}
	nonce := make([]byte, v.seal.NonceSize())
	if _, err := rand.Read(nonce); err != nil {
		return nil, err
	}
	return v.seal.Seal(append([]byte{sealVersion}, nonce...), nonce, plain, account[:]), nil
}

func (v *Vault) Open(account uuid.UUID, sealed []byte) (Identity, error) {
	var identity Identity
	start := 1 + v.seal.NonceSize()
	if len(sealed) < start || sealed[0] != sealVersion {
		return identity, ErrSealed
	}
	plain, err := v.seal.Open(nil, sealed[1:start], sealed[start:], account[:])
	if err != nil {
		return identity, ErrSealed
	}
	return identity, json.Unmarshal(plain, &identity)
}

func (v *Vault) PhoneKey(phone string) string {
	mac := hmac.New(sha256.New, v.phoneKey)
	mac.Write([]byte(phone))
	return hex.EncodeToString(mac.Sum(nil))
}
