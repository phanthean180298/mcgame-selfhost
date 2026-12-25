// The address a player comes from. A proxy may name it (X-Real-IP, PROXY protocol), but only a proxy
// inside our own network is believed: anybody else could write any address into the header.
package clientaddr

import (
	"net"
	"net/http"
	"net/netip"
	"strings"
)

const Header = "X-Real-IP"

var sharedByCarriers = netip.MustParsePrefix("100.64.0.0/10")

func IsOurs(address string) bool {
	ip, ok := parse(address)
	return ok && (ip.IsLoopback() || ip.IsPrivate())
}

func IsPublic(address string) bool {
	ip, ok := parse(address)
	return ok && ip.IsGlobalUnicast() && !ip.IsPrivate() && !sharedByCarriers.Contains(ip)
}

func OfRequest(r *http.Request, behindProxy bool) string {
	peer, ok := parse(r.RemoteAddr)
	if !ok {
		return ""
	}
	if behindProxy && IsOurs(r.RemoteAddr) {
		if named, ok := parse(r.Header.Get(Header)); ok {
			return named.String()
		}
	}
	return peer.String()
}

func parse(address string) (netip.Addr, bool) {
	if host, _, err := net.SplitHostPort(address); err == nil {
		address = host
	}
	ip, err := netip.ParseAddr(strings.TrimSpace(address))
	return ip.Unmap().WithZone(""), err == nil
}
