// Public account pages: register, reset password, change password, sign out everywhere.
// Plain HTML forms without scripts. Only the nginx edge reaches this port, so X-Real-IP is trusted.
// Cross-site posts are refused by http.CrossOriginProtection.
package accounthttp

import (
	"context"
	"embed"
	"errors"
	"html/template"
	"net"
	"net/http"
	"time"

	"go.uber.org/zap"

	"mcgame-server/internal/application/account"
)

const (
	maxFormBytes   = 8 << 10
	requestTimeout = 10 * time.Second
	stylePath      = "/account/style.css"
)

//go:embed page.html style.css
var files embed.FS

type Accounts interface {
	StartRegistration(ctx context.Context, input account.Registration, ip string) (string, error)
	ConfirmRegistration(ctx context.Context, token, code string) (string, error)
	StartReset(ctx context.Context, username, phone, ip string) (string, error)
	ConfirmReset(ctx context.Context, token, code, newPassword string) error
	ChangePassword(ctx context.Context, username, oldPassword, newPassword, ip string) error
	SignOutEverywhere(ctx context.Context, username, password, ip string) error
}

type Server struct {
	accounts Accounts
	page     *template.Template
	http     *http.Server
	logger   *zap.Logger
}

func NewServer(address string, accounts Accounts, logger *zap.Logger) (*Server, error) {
	page, err := template.ParseFS(files, "page.html")
	if err != nil {
		return nil, err
	}
	s := &Server{accounts: accounts, page: page, logger: logger}
	s.http = &http.Server{
		Addr:              address,
		Handler:           s.handler(),
		ReadHeaderTimeout: requestTimeout,
		ReadTimeout:       requestTimeout,
		WriteTimeout:      2 * requestTimeout,
		IdleTimeout:       time.Minute,
	}
	return s, nil
}

func (s *Server) handler() http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("GET /account/{$}", func(w http.ResponseWriter, r *http.Request) {
		http.Redirect(w, r, "/account/register", http.StatusSeeOther)
	})
	mux.HandleFunc("GET "+stylePath, func(w http.ResponseWriter, r *http.Request) {
		http.ServeFileFS(w, r, files, "style.css")
	})
	for path, form := range forms {
		mux.HandleFunc("GET /account/"+path, func(w http.ResponseWriter, _ *http.Request) {
			s.render(w, http.StatusOK, view{Form: form})
		})
	}
	mux.HandleFunc("POST /account/register", s.register)
	mux.HandleFunc("POST /account/register/confirm", s.confirmRegister)
	mux.HandleFunc("POST /account/forgot", s.forgot)
	mux.HandleFunc("POST /account/forgot/confirm", s.confirmForgot)
	mux.HandleFunc("POST /account/password", s.changePassword)
	mux.HandleFunc("POST /account/signout", s.signOut)
	return secureHeaders(http.NewCrossOriginProtection().Handler(mux))
}

func (s *Server) Start() error {
	s.logger.Info("Account pages starting", zap.String("addr", s.http.Addr))
	if err := s.http.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
		return err
	}
	return nil
}

func (s *Server) Stop() {
	ctx, cancel := context.WithTimeout(context.Background(), requestTimeout/2)
	defer cancel()
	_ = s.http.Shutdown(ctx)
}

func secureHeaders(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		header := w.Header()
		header.Set("Content-Security-Policy", "default-src 'none'; style-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'")
		header.Set("X-Content-Type-Options", "nosniff")
		header.Set("Referrer-Policy", "same-origin")
		if r.URL.Path != stylePath {
			header.Set("Cache-Control", "no-store")
		}
		r.Body = http.MaxBytesReader(w, r.Body, maxFormBytes)
		next.ServeHTTP(w, r)
	})
}

func clientIP(r *http.Request) string {
	if ip := net.ParseIP(r.Header.Get("X-Real-IP")); ip != nil {
		return ip.String()
	}
	host, _, err := net.SplitHostPort(r.RemoteAddr)
	if err != nil {
		return ""
	}
	return host
}
