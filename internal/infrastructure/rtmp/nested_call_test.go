package rtmp

import (
	"context"
	"errors"
	"testing"

	pkgerrors "mcgame-server/pkg/errors"
)

func TestNestedCallKeepsTheTurnAndStoresEveryCall(t *testing.T) {
	dispatcher := newTestDispatcher(t)
	stored, inner := 0, []string{}
	dispatcher.SetAfterCall(func(context.Context, string) { stored++ })
	dispatcher.Register("one", func(ctx *RPCContext, args []interface{}) (interface{}, error) {
		inner = append(inner, ctx.Method)
		return args[0], nil
	})
	dispatcher.Register("breaks", func(*RPCContext, []interface{}) (interface{}, error) { panic("no") })
	dispatcher.Register("closed", func(*RPCContext, []interface{}) (interface{}, error) { return nil, nil })
	dispatcher.SetGate(func(method string) error {
		if method == "closed" {
			return pkgerrors.ErrMethodNotFound
		}
		return nil
	})
	dispatcher.Register("many", func(ctx *RPCContext, _ []interface{}) (interface{}, error) {
		for i := range 3 {
			if got, err := dispatcher.Nested(ctx, "one", []interface{}{i}); err != nil || got != i {
				t.Errorf("call %d: %v %v", i, got, err)
			}
		}
		if _, err := dispatcher.Nested(ctx, "breaks", nil); !errors.Is(err, errHandlerPanic) {
			t.Errorf("panic: %v", err)
		}
		for _, method := range []string{"closed", "missing"} {
			if _, err := dispatcher.Nested(ctx, method, nil); !errors.Is(err, pkgerrors.ErrMethodNotFound) {
				t.Errorf("%s: %v", method, err)
			}
		}
		return ctx.Method, nil
	})
	got, err := dispatcher.Dispatch(playerConnection(t, dispatcher, "7"), "many", nil)
	if err != nil || got != "many" || len(inner) != 3 || inner[0] != "one" || stored != 5 {
		t.Fatalf("got %v %v, inner %v, stored %d", got, err, inner, stored)
	}
}
