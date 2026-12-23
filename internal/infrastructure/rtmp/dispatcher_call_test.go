package rtmp

import (
	"errors"
	"strconv"
	"testing"

	pkgerrors "mcgame-server/pkg/errors"

	"go.uber.org/zap"
)

func TestDispatch_NoCharacterChosenIsARefusal(t *testing.T) {
	d := NewRPCDispatcher(zap.NewNop())
	d.Register("bag", func(ctx *RPCContext, _ []interface{}) (interface{}, error) {
		return strconv.ParseInt(ctx.CharacterID, 10, 64)
	})
	conn := NewConnection(1, nil, d, zap.NewNop())
	conn.SetSession("s", "account", "")
	if _, err := d.Dispatch(conn, "bag", nil); !errors.Is(err, pkgerrors.ErrUnauthorized) {
		t.Fatalf("error %v", err)
	}
}
