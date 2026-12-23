package identity

import (
	"bytes"
	"errors"
	"strings"
	"testing"
	"time"

	"github.com/google/uuid"
)

var noon = time.Date(2026, 12, 23, 12, 0, 0, 0, vietnam)

func TestNew_WhoMayRegister(t *testing.T) {
	for name, c := range map[string]struct {
		fullName, birth string
		guardian        bool
		player          string
		want            error
		minor           bool
	}{
		"adult":                     {"Nguyễn Văn  An", "1990-05-01", false, "", nil, false},
		"eighteen today":            {"Nguyễn An", "2008-12-23", false, "", nil, false},
		"eighteen tomorrow":         {"Nguyễn An", "2008-12-24", false, "", nil, true},
		"sixteen today":             {"Nguyễn An", "2010-12-23", false, "", nil, true},
		"fifteen alone":             {"Nguyễn An", "2010-12-24", false, "", ErrGuardian, false},
		"child with parent":         {"Trần Thị Bình", "1985-01-01", true, "2015-01-01", nil, true},
		"parent is a child":         {"Trần Thị Bình", "2010-01-01", true, "2015-01-01", ErrGuardianAge, false},
		"parent without child date": {"Trần Thị Bình", "1985-01-01", true, "", ErrBirthDate, false},
		"born tomorrow":             {"Nguyễn An", "2026-12-24", false, "", ErrBirthDate, false},
		"born long ago":             {"Nguyễn An", "1800-01-01", false, "", ErrBirthDate, false},
		"one word":                  {"An", "1990-05-01", false, "", ErrName, false},
		"markup":                    {"<b>An</b> Nguyễn", "1990-05-01", false, "", ErrName, false},
	} {
		t.Run(name, func(t *testing.T) {
			got, err := New(c.fullName, c.birth, "0912345678", c.guardian, c.player, noon)
			if !errors.Is(err, c.want) {
				t.Fatalf("error %v, want %v", err, c.want)
			}
			if err == nil && got.IsMinor(noon) != c.minor {
				t.Fatalf("minor %v", got.IsMinor(noon))
			}
		})
	}
}

func TestIsMinor_UnreadableDateCountsAsMinor(t *testing.T) {
	if !(Identity{}).IsMinor(noon) {
		t.Fatal("an unknown age must not lift the limit")
	}
}

func TestVault(t *testing.T) {
	vault, err := NewVault(strings.Repeat("ab", KeyLength))
	if err != nil {
		t.Fatal(err)
	}
	owner, other := uuid.New(), uuid.New()
	identity := Identity{FullName: "Nguyễn Văn An", BirthDate: "1990-05-01", Phone: "0912345678"}
	sealed, err := vault.Seal(owner, identity)
	if err != nil {
		t.Fatal(err)
	}
	if bytes.Contains(sealed, []byte("1990")) || bytes.Contains(sealed, []byte("0912345678")) {
		t.Fatal("the record is readable")
	}
	if got, err := vault.Open(owner, sealed); err != nil || got != identity {
		t.Fatalf("opened %+v, %v", got, err)
	}
	if _, err := vault.Open(other, sealed); !errors.Is(err, ErrSealed) {
		t.Fatalf("another account opened it: %v", err)
	}
	sealed[len(sealed)-1] ^= 1
	if _, err := vault.Open(owner, sealed); !errors.Is(err, ErrSealed) {
		t.Fatalf("a changed record opened: %v", err)
	}
	if _, err := vault.Open(owner, nil); !errors.Is(err, ErrSealed) {
		t.Fatalf("empty: %v", err)
	}
	second, _ := NewVault(strings.Repeat("cd", KeyLength))
	if vault.PhoneKey("0912345678") == second.PhoneKey("0912345678") {
		t.Fatal("the digest does not depend on the key")
	}
	for _, bad := range []string{"", "xyz", "abcd"} {
		if _, err := NewVault(bad); !errors.Is(err, ErrKey) {
			t.Fatalf("key %q: %v", bad, err)
		}
	}
}
