// Wires the public account pages. They stay off unless account_http.enabled is set.
package main

import (
	"fmt"

	"go.uber.org/zap"

	appaccount "mcgame-server/internal/application/account"
	appauth "mcgame-server/internal/application/auth"
	domainauth "mcgame-server/internal/domain/auth"
	"mcgame-server/internal/infrastructure/accounthttp"
	"mcgame-server/internal/infrastructure/config"
	"mcgame-server/internal/infrastructure/persistence/postgres"
	redisstore "mcgame-server/internal/infrastructure/persistence/redis"
	"mcgame-server/internal/infrastructure/rtmp"
	"mcgame-server/internal/infrastructure/sms"
)

func newAccountPages(cfg config.AccountHTTPConfig, accounts *postgres.AccountRepository, sessions domainauth.SessionRepository, auth *appauth.Service, store *redisstore.ExpiringStore, kicker *rtmp.Server, log *zap.Logger) (*accounthttp.Server, error) {
	if !cfg.Enabled {
		return nil, nil
	}
	sender, err := sms.New(cfg.SMSProvider, log)
	if err != nil {
		return nil, fmt.Errorf("account pages: %w", err)
	}
	service := appaccount.NewService(accounts, sessions, auth, store, sender, kicker, log)
	return accounthttp.NewServer(cfg.Address(), service, log)
}

func featureGate(isEnabled func(name string) bool, methods map[string]string) func(method string) error {
	return func(method string) error {
		feature, isGated := methods[method]
		if !isGated || isEnabled(feature) {
			return nil
		}
		return fmt.Errorf("feature %q is switched off", feature)
	}
}

var gatedMethods = map[string]string{
	"pkInvite":        "pk",
	"marriageSeeking": "marriage",
	"marriageRequest": "marriage",
}
