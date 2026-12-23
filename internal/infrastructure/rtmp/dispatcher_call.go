// Runs one handler. A panic is logged with its stack and answered as an error, so one bad call does
// not cost the player the connection. Method names are metric labels only when a handler exists,
// because the client chooses the name.
package rtmp

import (
	"errors"
	"runtime/debug"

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
	return handler(ctx, args)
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
