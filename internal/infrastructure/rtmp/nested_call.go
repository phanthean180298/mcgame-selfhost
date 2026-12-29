// A call made by the server inside a call of the same player, as if the client had sent it: the same switch, the same
// safety around a panic, the same store after the call, and its own reason in the ledger. The outer call already holds
// the turn of the character, so nothing else can spend in between. The pace of the client does not count here.
package rtmp

import (
	"mcgame-server/internal/domain/audit"
	pkgerrors "mcgame-server/pkg/errors"
)

func (d *RPCDispatcher) Nested(outer *RPCContext, method string, args []interface{}) (interface{}, error) {
	d.mutex.RLock()
	handler, known := d.handlers[method]
	d.mutex.RUnlock()
	if !known {
		return nil, pkgerrors.ErrMethodNotFound
	}
	if d.gate != nil {
		if err := d.gate(method); err != nil {
			return nil, err
		}
	}
	inner := *outer
	inner.Method = method
	inner.Context = audit.WithReason(outer.Context, "rpc:"+method)
	result, err := d.call(handler, &inner, args)
	if d.afterCall != nil && inner.CharacterID != "" {
		d.afterCall(inner.Context, inner.CharacterID)
	}
	return result, err
}
