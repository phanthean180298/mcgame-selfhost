// Open-sourced by BaoLT

package stub

import (
	"net"
	"testing"

	"mcgame-server/internal/infrastructure/rtmp"

	"go.uber.org/zap"
)

func TestLimitedShopIsAnswered(t *testing.T) {
	result, err := NewHandler(zap.NewNop()).emptyLimitedShop(nil, nil)
	if err != nil {
		t.Fatal(err)
	}
	if goods, ok := result.(map[string]interface{}); !ok || goods == nil || len(goods) != 0 {
		t.Fatalf("the shop panel waits for an empty list, got %#v", result)
	}
}

func TestStubsLeaveTheQuestionBeforeAChangeOfChannelAlone(t *testing.T) {
	dispatcher := rtmp.NewRPCDispatcher(zap.NewNop())
	dispatcher.Register("inInstanceMap", func(*rtmp.RPCContext, []interface{}) (interface{}, error) { return false, nil })
	NewHandler(zap.NewNop()).RegisterHandlers(dispatcher)

	near, far := net.Pipe()
	defer near.Close()
	defer far.Close()
	conn := rtmp.NewConnection(1, near, dispatcher, zap.NewNop())
	conn.GetSession().AccountID = "1"
	answer, err := dispatcher.Dispatch(conn, "inInstanceMap", []interface{}{float64(27)})
	if err != nil || answer != false {
		t.Fatalf("the client waits for true or false, got %#v, %v", answer, err)
	}
}
