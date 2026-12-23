// Player accounts: register with a phone code, reset and change the password, sign out everywhere.
// A reset request answers the same way whether or not the account exists. Any password change
// closes every open session of the account.
package account

import (
	"context"

	"go.uber.org/zap"
	"golang.org/x/crypto/bcrypt"

	appauth "mcgame-server/internal/application/auth"
	domainauth "mcgame-server/internal/domain/auth"
	pkgerrors "mcgame-server/pkg/errors"
)

type Accounts interface {
	domainauth.AccountRepository
	Register(ctx context.Context, account *domainauth.Account, phone string) (bool, error)
	Phone(ctx context.Context, username string) (string, error)
}

type Authenticator interface {
	Authenticate(ctx context.Context, req *appauth.LoginRequest) (*domainauth.Account, error)
	ClearFailures(ctx context.Context, username string) error
}

type Kicker interface {
	ForceDisconnectAccount(accountID string, excludeConnID uint32) int
}

type Service struct {
	accounts Accounts
	sessions domainauth.SessionRepository
	auth     Authenticator
	store    ExpiringStore
	sms      SMSSender
	kicker   Kicker
	logger   *zap.Logger
}

func NewService(accounts Accounts, sessions domainauth.SessionRepository, auth Authenticator, store ExpiringStore, sms SMSSender, kicker Kicker, logger *zap.Logger) *Service {
	return &Service{accounts: accounts, sessions: sessions, auth: auth, store: store, sms: sms, kicker: kicker, logger: logger}
}

type Registration struct {
	Username string
	Password string
	Email    string
	Phone    string
}

func (s *Service) StartRegistration(ctx context.Context, input Registration, ip string) (string, error) {
	username, err := normalizeUsername(input.Username)
	if err != nil {
		return "", err
	}
	if err := checkPassword(input.Password, username); err != nil {
		return "", err
	}
	email, err := normalizeEmail(input.Email)
	if err != nil {
		return "", err
	}
	phone, err := normalizePhone(input.Phone)
	if err != nil {
		return "", err
	}
	exists, err := s.accounts.ExistsByUsername(ctx, username)
	if err != nil {
		return "", err
	}
	if exists {
		return "", ErrTaken
	}
	if err := s.allowSending(ctx, phone, ip); err != nil {
		return "", err
	}
	hash, err := hashPassword(input.Password)
	if err != nil {
		return "", err
	}
	return s.openRequest(ctx, pendingRequest{
		Purpose: purposeRegister, Username: username, PasswordHash: hash, Email: email, Phone: phone,
	}, true)
}

func (s *Service) ConfirmRegistration(ctx context.Context, token, code string) (string, error) {
	request, err := s.redeem(ctx, purposeRegister, token, code)
	if err != nil {
		return "", err
	}
	account := domainauth.NewHashedAccount(request.Username, request.PasswordHash, request.Email)
	created, err := s.accounts.Register(ctx, account, request.Phone)
	if err != nil {
		return "", err
	}
	if !created {
		return "", ErrTaken
	}
	s.logger.Info("Account registered", zap.String("account_id", account.ID.String()))
	return request.Username, nil
}

func (s *Service) StartReset(ctx context.Context, rawUsername, rawPhone, ip string) (string, error) {
	username, err := normalizeUsername(rawUsername)
	if err != nil {
		return "", err
	}
	phone, err := normalizePhone(rawPhone)
	if err != nil {
		return "", err
	}
	if err := s.allowSending(ctx, phone, ip); err != nil {
		return "", err
	}
	stored, err := s.accounts.Phone(ctx, username)
	if err != nil && !pkgerrors.Is(err, pkgerrors.ErrAccountNotFound) {
		return "", err
	}
	isOwner := err == nil && stored != "" && stored == phone
	return s.openRequest(ctx, pendingRequest{Purpose: purposeReset, Username: username, Phone: phone}, isOwner)
}

func (s *Service) ConfirmReset(ctx context.Context, token, code, newPassword string) error {
	if err := checkPassword(newPassword, ""); err != nil {
		return err
	}
	request, err := s.redeem(ctx, purposeReset, token, code)
	if err != nil {
		return err
	}
	account, err := s.accounts.FindByUsername(ctx, request.Username)
	if err != nil {
		return err
	}
	return s.replacePassword(ctx, account, newPassword)
}

func (s *Service) ChangePassword(ctx context.Context, username, oldPassword, newPassword, ip string) error {
	account, err := s.authenticate(ctx, username, oldPassword, ip)
	if err != nil {
		return err
	}
	if err := checkPassword(newPassword, account.Username); err != nil {
		return err
	}
	return s.replacePassword(ctx, account, newPassword)
}

func (s *Service) SignOutEverywhere(ctx context.Context, username, password, ip string) error {
	account, err := s.authenticate(ctx, username, password, ip)
	if err != nil {
		return err
	}
	return s.closeSessions(ctx, account)
}

func (s *Service) authenticate(ctx context.Context, username, password, ip string) (*domainauth.Account, error) {
	return s.auth.Authenticate(ctx, &appauth.LoginRequest{Username: username, Password: clientPassword(password), IPAddress: ip})
}

func (s *Service) replacePassword(ctx context.Context, account *domainauth.Account, password string) error {
	hash, err := hashPassword(password)
	if err != nil {
		return err
	}
	updated := *account
	updated.PasswordHash = hash
	if err := s.accounts.Update(ctx, &updated); err != nil {
		return err
	}
	if err := s.auth.ClearFailures(ctx, account.Username); err != nil {
		s.logger.Warn("Login failures not cleared", zap.Error(err))
	}
	return s.closeSessions(ctx, account)
}

func (s *Service) closeSessions(ctx context.Context, account *domainauth.Account) error {
	err := s.sessions.DeleteByAccountID(ctx, account.ID)
	s.kicker.ForceDisconnectAccount(account.ID.String(), 0)
	return err
}

func hashPassword(password string) (string, error) {
	hash, err := bcrypt.GenerateFromPassword([]byte(clientPassword(password)), bcrypt.DefaultCost)
	return string(hash), err
}
