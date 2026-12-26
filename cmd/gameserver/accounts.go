// Wires the public web pages: posts always, account pages only when account_http.enabled is set.
package main

import (
	"fmt"

	"go.uber.org/zap"

	appaccount "mcgame-server/internal/application/account"
	appauth "mcgame-server/internal/application/auth"
	appmail "mcgame-server/internal/application/mail"
	"mcgame-server/internal/application/playtime"
	appwatch "mcgame-server/internal/application/watch"
	domainauth "mcgame-server/internal/domain/auth"
	"mcgame-server/internal/domain/identity"
	"mcgame-server/internal/infrastructure/accounthttp"
	"mcgame-server/internal/infrastructure/config"
	"mcgame-server/internal/infrastructure/config/store"
	"mcgame-server/internal/infrastructure/persistence/postgres"
	redisstore "mcgame-server/internal/infrastructure/persistence/redis"
	"mcgame-server/internal/infrastructure/rtmp"
	"mcgame-server/internal/infrastructure/sms"
	pkgerrors "mcgame-server/pkg/errors"
)

func newAccountPages(cfg config.AccountHTTPConfig, accounts *postgres.AccountRepository, sessions domainauth.SessionRepository, auth *appauth.Service, codes *redisstore.ExpiringStore, kicker *rtmp.Server, vault *identity.Vault, ageRating func() string, log *zap.Logger) (*accounthttp.Server, error) {
	if !cfg.Enabled {
		return accounthttp.NewServer(cfg.Address(), nil, ageRating, log)
	}
	sender, err := sms.New(cfg.SMSProvider, log)
	if err != nil {
		return nil, fmt.Errorf("account pages: %w", err)
	}
	service := appaccount.NewService(accounts, sessions, auth, codes, sender, kicker, vault, log)
	return accounthttp.NewServer(cfg.Address(), service, ageRating, log)
}

func featureGate(isEnabled func(name string) bool, methods map[string]string) func(method string) error {
	return func(method string) error {
		feature, isGated := methods[method]
		if !isGated || isEnabled(feature) {
			return nil
		}
		return fmt.Errorf("feature %q is switched off: %w", feature, pkgerrors.ErrMethodNotFound)
	}
}

var gatedMethods = map[string]string{
	"pkInvite":        "pk",
	"marriageSeeking": "marriage",
	"marriageRequest": "marriage",
	"newTrade":        "trade",
	"tradeAddItem":    "trade",
	"tradeLock":       "trade",
	"tradeConfirm":    "trade",
	"tradeSetMoney":   "gold_transfer",
	"auctionSearch":   "auction",
	"closeAuction":    "auction",
}

func newWatch(book *postgres.WatchRepository, players *rtmp.Server, mails *appmail.Service, settings *store.Store, log *zap.Logger) *appwatch.Service {
	return appwatch.NewService(book, players, mails, func() appwatch.Settings {
		return appwatch.Settings{AddressAccounts: settings.AlertAccounts(), LongHours: settings.AlertLongHours(), Score: settings.AlertBotScore()}
	}, log)
}

func newPlayTime(accounts *postgres.AccountRepository, vault *identity.Vault, players *rtmp.Server, settings *store.Store, log *zap.Logger) *playtime.Tracker {
	return playtime.NewTracker(accounts, vault, players, func() playtime.Rules {
		return playtime.Rules{IdentityRequired: settings.IdentityRequired(), MinorSeconds: settings.MinorDailyMinutes() * 60}
	}, log)
}
