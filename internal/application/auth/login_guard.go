// Login lockout. Wrong passwords are counted per account and per address; reaching the limit
// blocks further tries until the window passes after the last counted failure. An address gets a
// higher limit because players in an internet cafe share one.
package auth

import (
	"context"
	"strings"
	"time"
)

const addressLimitFactor = 5

type Counter interface {
	Count(ctx context.Context, key string) (int64, error)
	Increment(ctx context.Context, key string, ttl time.Duration) (int64, error)
	Reset(ctx context.Context, key string) error
}

type LoginGuard struct {
	counter Counter
	policy  func() (attempts int, window time.Duration)
}

func NewLoginGuard(counter Counter, policy func() (int, time.Duration)) *LoginGuard {
	return &LoginGuard{counter: counter, policy: policy}
}

func accountKey(username string) string { return "login:fail:account:" + strings.ToLower(username) }

func addressKey(ip string) string { return "login:fail:address:" + ip }

func (g *LoginGuard) Locked(ctx context.Context, username, ip string) (bool, error) {
	attempts, _ := g.policy()
	if attempts <= 0 {
		return false, nil
	}
	failures, err := g.counter.Count(ctx, accountKey(username))
	if err != nil {
		return false, err
	}
	if failures >= int64(attempts) {
		return true, nil
	}
	if ip == "" {
		return false, nil
	}
	failures, err = g.counter.Count(ctx, addressKey(ip))
	return failures >= int64(attempts*addressLimitFactor), err
}

func (g *LoginGuard) Failed(ctx context.Context, username, ip string) error {
	_, window := g.policy()
	if _, err := g.counter.Increment(ctx, accountKey(username), window); err != nil {
		return err
	}
	if ip == "" {
		return nil
	}
	_, err := g.counter.Increment(ctx, addressKey(ip), window)
	return err
}

func (g *LoginGuard) Succeeded(ctx context.Context, username string) error {
	return g.counter.Reset(ctx, accountKey(username))
}
