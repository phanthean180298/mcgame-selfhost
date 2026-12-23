// Runs one handler. A panic is logged with its stack and answered as an error, so one bad call does
// not cost the player the connection. Method names are metric labels only when a handler exists,
// because the client chooses the name. Many handlers read the character id first; before a character is
// chosen that fails as a number that cannot be read, which is a refused call and not a fault.
package rtmp

import (
	"errors"
	"runtime/debug"
	"strconv"

	"mcgame-server/internal/infrastructure/metrics"
	pkgerrors "mcgame-server/pkg/errors"

	"go.uber.org/zap"
)

var errHandlerPanic = errors.New("the call failed")

func (d *RPCDispatcher) call(handler HandlerFunc, ctx *RPCContext, args []interface{}) (result interface{}, err error) {
	defer func() {
		if cause := recover(); cause != nil {
			d.logger.Error("RPC handler panicked",
				zap.Uint32("conn_id", ctx.ConnID),
				zap.String("method", ctx.Method),
				zap.Any("cause", cause),
				zap.ByteString("stack", debug.Stack()))
			result, err = nil, errHandlerPanic
		}
	}()
	result, err = handler(ctx, args)
	var unread *strconv.NumError
	if ctx.CharacterID == "" && errors.As(err, &unread) {
		return result, pkgerrors.ErrUnauthorized
	}
	return result, err
}

func outcomeOf(err error) string {
	switch {
	case err == nil:
		return metrics.OutcomeOK
	case errors.Is(err, errHandlerPanic):
		return metrics.OutcomePanic
	case pkgerrors.IsExpected(err):
		return metrics.OutcomeRejected
	default:
		return metrics.OutcomeFailed
	}
}

func (d *RPCDispatcher) metricName(method string) string {
	d.mutex.RLock()
	defer d.mutex.RUnlock()
	if _, known := d.handlers[method]; known {
		return method
	}
	return metrics.UnknownMethod
}
