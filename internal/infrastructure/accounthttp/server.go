// Public account pages: register, reset password, change password, sign out everywhere, read your
// data, close the account, and the legal documents.
// Plain HTML forms without scripts. X-Real-IP is believed only from our own network (clientaddr).
// Cross-site posts are refused by http.CrossOriginProtection.
// Without accounts only the read-only posts of the web page are served.
package accounthttp

import (
	"context"
	"embed"
	"errors"
	"html/template"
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

//go:embed page.html nav.html document.html style.css
var files embed.FS

type Accounts interface {
	StartRegistration(ctx context.Context, input account.Registration, ip string) (string, error)
	ConfirmRegistration(ctx context.Context, token, code string) (string, error)
	StartReset(ctx context.Context, username, phone, ip string) (string, error)
	ConfirmReset(ctx context.Context, token, code, newPassword string) error
	ChangePassword(ctx context.Context, username, oldPassword, newPassword, ip string) error
	SignOutEverywhere(ctx context.Context, username, password, ip string) error
	PersonalData(ctx context.Context, username, password, ip string) ([]byte, error)
	Close(ctx context.Context, username, password, ip string) error
}

type Server struct {
	accounts  Accounts
	page      *template.Template
	http      *http.Server
	ageRating func() string
	posts     *postShelf
	logger    *zap.Logger
}

func NewServer(address string, accounts Accounts, ageRating func() string, logger *zap.Logger) (*Server, error) {
	page, err := template.ParseFS(files, "page.html", "nav.html")
	if err != nil {
		return nil, err
	}
	s := &Server{accounts: accounts, page: page, ageRating: ageRating, logger: logger}
	handler, err := s.handler()
	if err != nil {
		return nil, err
	}
	s.http = &http.Server{
		Addr:              address,
		Handler:           handler,
		ReadHeaderTimeout: requestTimeout,
		ReadTimeout:       requestTimeout,
		WriteTimeout:      2 * requestTimeout,
		IdleTimeout:       time.Minute,
	}
	return s, nil
}

func (s *Server) handler() (http.Handler, error) {
	mux := http.NewServeMux()
	mux.HandleFunc("GET /site/posts", s.listPosts)
	mux.HandleFunc("GET /site/posts/{slug}", s.onePost)
	if s.accounts != nil {
		if err := s.accountPages(mux); err != nil {
			return nil, err
		}
	}
	return secureHeaders(http.NewCrossOriginProtection().Handler(mux)), nil
}

func (s *Server) accountPages(mux *http.ServeMux) error {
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
	mux.HandleFunc("POST /account/data", s.personalData)
	mux.HandleFunc("POST /account/close", s.closeAccount)
	return s.documentPages(mux)
}

func (s *Server) Start() error {
	s.logger.Info("Web pages starting", zap.String("addr", s.http.Addr), zap.Bool("accounts", s.accounts != nil))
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
