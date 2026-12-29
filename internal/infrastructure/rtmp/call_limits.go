// How often a client may call. Methods with their own pause (setDefaultRateLimits, from the client's
// RPCConfig.as) keep it. Every other method may be called ten times at once and then five times a
// second, and one connection may make 100 calls at once and then 30 a second. Before sign-in only
// the calls in openBeforeSignIn are answered. Logged names and arguments are cut, because the client
// chooses them, and MD5 texts are hidden, because they are passwords.
package rtmp

import (
	"context"
	"errors"
	"fmt"
	"regexp"
	"strings"
	"time"

	"github.com/jackc/pgx/v5/pgconn"

	pkgerrors "mcgame-server/pkg/errors"
)

const (
	callsPerSecond       = 30
	callBurst            = 100
	methodCallsPerSecond = 5
	methodBurst          = 10
	maxTrackedMethods    = 512
	maxLoggedName        = 64
	maxLoggedArgs        = 1024

	busyMessage = "Hệ thống đang bận, hãy thử lại sau."
)

var openBeforeSignIn = map[string]bool{
	"onConnectAuth":       true,
	"checkNetDelay":       true,
	"getLineInfo":         true,
	"getShopConfig":       true,
	"getLimitShopConfig":  true,
	"getRemainShopConfig": true,
}

type bucket struct {
	tokens   float64
	refilled time.Time
}

func (b bucket) take(now time.Time, rate, burst float64) (bucket, bool) {
	tokens := min(burst, b.tokens+now.Sub(b.refilled).Seconds()*rate)
	if tokens < 1 {
		return bucket{tokens: tokens, refilled: now}, false
	}
	return bucket{tokens: tokens - 1, refilled: now}, true
}

type callBudget struct {
	all     bucket
	methods map[string]bucket
}

func newCallBudget(now time.Time) callBudget {
	return callBudget{all: bucket{tokens: callBurst, refilled: now}, methods: map[string]bucket{}}
}

func (b *callBudget) allow(method string, now time.Time) bool {
	var ok bool
	if b.all, ok = b.all.take(now, callsPerSecond, callBurst); !ok {
		return false
	}
	one, known := b.methods[method]
	if !known {
		if len(b.methods) >= maxTrackedMethods {
			return false
		}
		one = bucket{tokens: methodBurst, refilled: now}
	}
	b.methods[method], ok = one.take(now, methodCallsPerSecond, methodBurst)
	return ok
}

func (d *RPCDispatcher) checkRateLimit(conn *Connection, method string) error {
	d.mutex.RLock()
	pause, hasPause := d.rateLimits[method]
	d.mutex.RUnlock()

	session := conn.GetSession()
	conn.mutex.Lock()
	defer conn.mutex.Unlock()

	now := time.Now()
	conn.rhythm.Note(method, now)
	if !conn.calls.allow(method, now) {
		return pkgerrors.ErrRateLimited
	}
	if !hasPause {
		return nil
	}
	if last, called := session.RateLimits[method]; called && now.Sub(last) < pause {
		return pkgerrors.ErrRateLimited
	}
	session.RateLimits[method] = now
	return nil
}

func loggedName(method string) string {
	if len(method) > maxLoggedName {
		return method[:maxLoggedName]
	}
	return method
}

var passwordProof = regexp.MustCompile(`\b[0-9a-fA-F]{32}\b`)

func loggedArgs(method string, args []interface{}) string {
	if strings.Contains(strings.ToLower(method), "pass") || method == "onConnectAuth" {
		return "[hidden]"
	}
	text := passwordProof.ReplaceAllString(fmt.Sprintf("%+v", args), "[hidden]")
	if len(text) > maxLoggedArgs {
		return text[:maxLoggedArgs]
	}
	return text
}

func PublicMessage(err error) string {
	var refused *pgconn.PgError
	var unreachable *pgconn.ConnectError
	if errors.As(err, &refused) || errors.As(err, &unreachable) ||
		errors.Is(err, context.DeadlineExceeded) || errors.Is(err, context.Canceled) {
		return busyMessage
	}
	return err.Error()
}
