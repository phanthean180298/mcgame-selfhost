// Tests for the secondary password rules.
package auth

import (
	"errors"
	"testing"
)

const otherMD5 = "0123456789abcdef0123456789abcdef"

func TestSecondaryPassword_UnsetMeansTheDefault(t *testing.T) {
	for _, stored := range []string{"", defaultSecondaryMD5} {
		account := &Account{SecondaryPassword: stored}
		if account.HasSecondaryPassword() || !account.CheckSecondaryPassword(defaultSecondaryMD5) {
			t.Fatalf("stored %q must accept the default", stored)
		}
		if account.CheckSecondaryPassword("") || account.CheckSecondaryPassword(otherMD5) {
			t.Fatalf("stored %q must accept only the default", stored)
		}
	}
}

func TestSetSecondaryPassword_StoresBcryptAndEndsTheDefault(t *testing.T) {
	account := &Account{}
	if err := account.SetSecondaryPassword("not-md5"); !errors.Is(err, ErrInvalidSecondaryPassword) {
		t.Fatalf("bad input accepted: %v", err)
	}
	if err := account.SetSecondaryPassword(otherMD5); err != nil {
		t.Fatal(err)
	}
	if !IsBcryptHash(account.SecondaryPassword) || !account.CheckSecondaryPassword(otherMD5) || account.CheckSecondaryPassword(defaultSecondaryMD5) {
		t.Fatal("stored password must be bcrypt and match only itself")
	}
	if err := account.SetSecondaryPassword(defaultSecondaryMD5); err != nil || !account.CheckSecondaryPassword(defaultSecondaryMD5) {
		t.Fatalf("a player may go back to the default: %v", err)
	}
}

func TestCheckSecondaryPassword_AcceptsLegacyMD5(t *testing.T) {
	account := &Account{SecondaryPassword: otherMD5}
	if !account.CheckSecondaryPassword(otherMD5) || account.CheckSecondaryPassword("bad-hash") {
		t.Fatal("a stored MD5 must keep working")
	}
}
