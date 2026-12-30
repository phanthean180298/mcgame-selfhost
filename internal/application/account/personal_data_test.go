package account

import (
	"bytes"
	"context"
	"errors"
	"strings"
	"testing"

	"mcgame-server/internal/domain/identity"
	pkgerrors "mcgame-server/pkg/errors"
)

func TestRegister_NeedsConsentAndAGuardianForAChild(t *testing.T) {
	for name, c := range map[string]struct {
		change func(*Registration)
		want   error
	}{
		"no consent":   {func(r *Registration) { r.Accepted = false }, ErrConsent},
		"no name":      {func(r *Registration) { r.FullName = "" }, identity.ErrName},
		"child alone":  {func(r *Registration) { r.BirthDate = "2020-01-01" }, identity.ErrGuardian},
		"child helped": {func(r *Registration) { r.ByGuardian, r.PlayerBirthDate = true, "2020-01-01" }, nil},
	} {
		t.Run(name, func(t *testing.T) {
			input := adult("hocsinh1", testPhone)
			c.change(&input)
			f := newFixture()
			if _, err := f.StartRegistration(context.Background(), input, testIP); !errors.Is(err, c.want) {
				t.Fatalf("got %v, want %v", err, c.want)
			}
		})
	}
}

func TestPendingRequestHidesTheIdentity(t *testing.T) {
	f := newFixture()
	if _, err := f.StartRegistration(context.Background(), adult("hocsinh1", testPhone), testIP); err != nil {
		t.Fatal(err)
	}
	for key, e := range f.store.entries {
		if strings.Contains(key, testPhone) || bytes.Contains(e.value, []byte(testPhone)) || bytes.Contains(e.value, []byte("1990-05")) {
			t.Fatalf("%s holds readable personal data", key)
		}
	}
}

func TestPersonalDataAndClosing(t *testing.T) {
	ctx, f := context.Background(), newFixture()
	if err := f.register(t, "hocsinh1", testPhone); err != nil {
		t.Fatal(err)
	}
	if _, err := f.PersonalData(ctx, "hocsinh1", "wrong-password", testIP); !errors.Is(err, pkgerrors.ErrInvalidCredentials) {
		t.Fatalf("wrong password: %v", err)
	}
	data, err := f.PersonalData(ctx, "hocsinh1", goodPassword, testIP)
	if err != nil || !bytes.Contains(data, []byte(testPhone)) || !bytes.Contains(data, []byte("characters")) {
		t.Fatalf("%s, %v", data, err)
	}
	if err := f.Close(ctx, "hocsinh1", goodPassword, testIP); err != nil || f.out.kicked != 1 {
		t.Fatalf("close: %v, kicked %d", err, f.out.kicked)
	}
	if err := f.signIn(goodPassword); !errors.Is(err, pkgerrors.ErrInvalidCredentials) {
		t.Fatalf("a closed account signed in: %v", err)
	}
}
