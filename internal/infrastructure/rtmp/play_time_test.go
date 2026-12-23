package rtmp

import "testing"

func TestFirstConnectionCanBeSentAway(t *testing.T) {
	server := newTestServer(t)
	first := server.AllocateConnection()
	first.SetSession("sess-1", "acc-1", "user1")
	server.EndPlayTime("acc-1")
	if server.IsAccountOnline("acc-1", 0) {
		t.Fatal("the first connection after a start is still there")
	}
}
