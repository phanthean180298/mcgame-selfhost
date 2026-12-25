// Open-sourced by BaoLT

// Auth service handles authentication and session management use cases.
// Provides login, session validation, and logout operations. Registration is in application/account.
// Manages account state including ban status and last login tracking.
// Login rehashes legacy MD5 password rows to bcrypt(storedMD5) on first
// successful login (F1.5 hardening, 2026-05-03) so a stolen DB row is no
// longer a working credential on its own. The Flash client keeps sending
// MD5(plaintext); after rehash the bcrypt branch wins on the next login.
package auth

import (
	"context"
	"runtime"

	"github.com/google/uuid"
	"go.uber.org/zap"
	"golang.org/x/crypto/bcrypt"

	"mcgame-server/internal/domain/auth"
	pkgerrors "mcgame-server/pkg/errors"
)

type Service struct {
	accountRepo auth.AccountRepository
	sessionRepo auth.SessionRepository
	guard       *LoginGuard
	history     LoginHistory
	addresses   AddressBook
	logger      *zap.Logger
	checks      chan struct{}
	passwords   *passwordMemory
}

type LoginHistory interface {
	RecordLogin(ctx context.Context, username, ip string, successful bool, reason string) error
}

type AddressBook interface {
	IsBlocked(ctx context.Context, address string) (bool, error)
}

func (s *Service) SetAddressBook(addresses AddressBook) {
	s.addresses = addresses
}

func (s *Service) SetLoginGuard(guard *LoginGuard) {
	s.guard = guard
}

func (s *Service) SetLoginHistory(history LoginHistory) {
	s.history = history
}

func NewService(
	accountRepo auth.AccountRepository,
	sessionRepo auth.SessionRepository,
	logger *zap.Logger,
) *Service {
	return &Service{
		passwords:   newPasswordMemory(),
		checks:      make(chan struct{}, max(1, runtime.GOMAXPROCS(0)/2)),
		accountRepo: accountRepo,
		sessionRepo: sessionRepo,
		logger:      logger,
	}
}

type LoginRequest struct {
	Username  string
	Password  string
	IPAddress string
}

type LoginResponse struct {
	SessionID string
	AccountID string
	Username  string
}

func (s *Service) Login(ctx context.Context, req *LoginRequest) (*LoginResponse, error) {
	account, err := s.Authenticate(ctx, req)
	if err != nil {
		return nil, err
	}

	_ = s.sessionRepo.DeleteByAccountID(ctx, account.ID)

	session, err := auth.NewSession(account.ID, account.Username, req.IPAddress)
	if err != nil {
		return nil, err
	}

	if err := s.sessionRepo.Save(ctx, session); err != nil {
		return nil, err
	}

	_ = s.accountRepo.UpdateLastLogin(ctx, account.ID)

	s.logger.Info("User logged in",
		zap.String("username", account.Username))

	return &LoginResponse{
		SessionID: session.ID,
		AccountID: account.ID.String(),
		Username:  account.Username,
	}, nil
}

func (s *Service) Authenticate(ctx context.Context, req *LoginRequest) (*auth.Account, error) {
	if s.addresses != nil {
		blocked, err := s.addresses.IsBlocked(ctx, req.IPAddress)
		if err != nil {
			return nil, err
		}
		if blocked {
			s.recordLogin(ctx, req, false, "address_blocked")
			return nil, pkgerrors.ErrAddressBlocked
		}
	}
	if s.guard != nil {
		locked, err := s.guard.Locked(ctx, req.Username, req.IPAddress)
		if err != nil {
			return nil, err
		}
		if locked {
			s.recordLogin(ctx, req, false, "locked")
			return nil, pkgerrors.ErrTooManyAttempts
		}
	}

	account, err := s.accountRepo.FindByUsername(ctx, req.Username)
	if err != nil && !pkgerrors.Is(err, pkgerrors.ErrAccountNotFound) {
		return nil, err
	}
	known := err == nil
	if known {
		if known, err = s.checkPassword(ctx, account, req.Password); err != nil {
			return nil, err
		}
	}
	if !known {
		if s.guard != nil {
			if err := s.guard.Failed(ctx, req.Username, req.IPAddress); err != nil {
				return nil, err
			}
		}
		s.recordLogin(ctx, req, false, "wrong_password")
		return nil, pkgerrors.ErrInvalidCredentials
	}

	if account.IsBannedNow() {
		s.recordLogin(ctx, req, false, "banned")
		return nil, pkgerrors.ErrAccountBanned
	}
	if !auth.IsBcryptHash(account.PasswordHash) {
		s.rehashLegacyPassword(ctx, account)
	}
	if s.guard != nil {
		if err := s.guard.Succeeded(ctx, req.Username); err != nil {
			s.logger.Warn("Login failures not cleared", zap.Error(err))
		}
	}
	s.recordLogin(ctx, req, true, "")
	return account, nil
}

func (s *Service) ClearFailures(ctx context.Context, username string) error {
	if s.guard == nil {
		return nil
	}
	return s.guard.Succeeded(ctx, username)
}

func (s *Service) recordLogin(ctx context.Context, req *LoginRequest, successful bool, reason string) {
	if s.history == nil {
		return
	}
	if err := s.history.RecordLogin(ctx, req.Username, req.IPAddress, successful, reason); err != nil {
		s.logger.Warn("Login history not stored", zap.Error(err))
	}
}

func (s *Service) ValidateSession(ctx context.Context, sessionID string) (*auth.Session, error) {
	session, err := s.sessionRepo.Get(ctx, sessionID)
	if err != nil {
		return nil, pkgerrors.ErrSessionExpired
	}

	if session.IsExpired() {
		_ = s.sessionRepo.Delete(ctx, sessionID)
		return nil, pkgerrors.ErrSessionExpired
	}

	_ = s.sessionRepo.Refresh(ctx, sessionID)

	return session, nil
}

func (s *Service) Logout(ctx context.Context, sessionID string) error {
	if err := s.sessionRepo.Delete(ctx, sessionID); err != nil {
		return err
	}

	s.logger.Debug("Session terminated", zap.String("session_id", sessionID))
	return nil
}

func (s *Service) GetAccount(ctx context.Context, accountID uuid.UUID) (*auth.Account, error) {
	return s.accountRepo.FindByID(ctx, accountID)
}

func (s *Service) rehashLegacyPassword(ctx context.Context, account *auth.Account) {
	rehashed, err := bcrypt.GenerateFromPassword([]byte(account.PasswordHash), bcrypt.DefaultCost)
	if err != nil {
		s.logger.Warn("legacy MD5 rehash failed",
			zap.String("username", account.Username),
			zap.Error(err))
		return
	}

	account.PasswordHash = string(rehashed)
	if err := s.accountRepo.Update(ctx, account); err != nil {
		s.logger.Warn("legacy MD5 rehash persist failed",
			zap.String("username", account.Username),
			zap.Error(err))
		return
	}

	s.logger.Info("legacy MD5 rehashed to bcrypt",
		zap.String("username", account.Username))
}
