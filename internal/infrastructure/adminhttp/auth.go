// Secret check for the admin HTTP server. Every path except /health needs the shared secret in
// X-Admin-Secret or as a bearer token, compared in constant time. Start refuses to run with an
// empty, default or short secret, in every environment.
package adminhttp

import (
	"crypto/sha256"
	"crypto/subtle"
	"errors"
	"net/http"
	"strings"
)

const (
	healthPath      = "/health"
	minSecretLength = 16
	bearerPrefix    = "Bearer "
)

var errWeakSecret = errors.New("admin_http.secret must be set to a random value of at least 16 characters (run make game setup)")

func validateSecret(secret string) error {
	if len(strings.TrimSpace(secret)) < minSecretLength {
		return errWeakSecret
	}
	return nil
}

func presentedSecret(r *http.Request) string {
	if secret := r.Header.Get("X-Admin-Secret"); secret != "" {
		return secret
	}
	header := r.Header.Get("Authorization")
	if !strings.HasPrefix(header, bearerPrefix) {
		return ""
	}
	return strings.TrimPrefix(header, bearerPrefix)
}

func secretsMatch(presented, expected string) bool {
	a := sha256.Sum256([]byte(presented))
	b := sha256.Sum256([]byte(expected))
	return subtle.ConstantTimeCompare(a[:], b[:]) == 1
}

func (s *Server) requireSecret(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path == healthPath {
			next.ServeHTTP(w, r)
			return
		}
		if validateSecret(s.config.Secret) != nil || !secretsMatch(presentedSecret(r), s.config.Secret) {
			s.writeJSON(w, http.StatusUnauthorized, adminErrorResponse{OK: false, Message: "invalid admin secret"})
			return
		}
		next.ServeHTTP(w, r)
	})
}
