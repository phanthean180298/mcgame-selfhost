package clientaddr

import (
	"net/http/httptest"
	"testing"
)

func TestOfRequest_BelievesOnlyOurOwnProxy(t *testing.T) {
	for name, c := range map[string]struct {
		peer, header string
		behindProxy  bool
		want         string
	}{
		"our proxy names the player":       {"172.18.0.5:4000", "203.0.113.7", true, "203.0.113.7"},
		"a stranger writes the header":     {"198.51.100.9:4000", "203.0.113.7", true, "198.51.100.9"},
		"no proxy is expected":             {"172.18.0.5:4000", "203.0.113.7", false, "172.18.0.5"},
		"the header is missing":            {"172.18.0.5:4000", "", true, "172.18.0.5"},
		"the header is not an address":     {"172.18.0.5:4000", "1.2.3.4, 5.6.7.8", true, "172.18.0.5"},
		"IPv6 through our proxy":           {"[::1]:4000", "2001:db8::7", true, "2001:db8::7"},
		"IPv4 written as IPv6 is the same": {"[::ffff:172.18.0.5]:4000", "::ffff:203.0.113.7", true, "203.0.113.7"},
		"no peer":                          {"", "203.0.113.7", true, ""},
	} {
		t.Run(name, func(t *testing.T) {
			r := httptest.NewRequest("GET", "/play", nil)
			r.RemoteAddr = c.peer
			r.Header.Set(Header, c.header)
			if got := OfRequest(r, c.behindProxy); got != c.want {
				t.Fatalf("got %q, want %q", got, c.want)
			}
		})
	}
}

func TestIsPublic(t *testing.T) {
	for address, want := range map[string]bool{
		"203.0.113.7": true, "2001:db8::7": true,
		"172.18.0.1": false, "127.0.0.1": false, "100.64.3.2": false, "fd00::1": false, "::1": false, "": false,
	} {
		if got := IsPublic(address); got != want {
			t.Errorf("IsPublic(%q) = %v", address, got)
		}
	}
}
