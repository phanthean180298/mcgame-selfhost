// Walk messages of others share a network write; everything else leaves at once and in order.
package play

import (
	"io"
	"net"
	"testing"
	"time"
)

func TestWalkMessagesShareAWrite(t *testing.T) {
	near, far := net.Pipe()
	defer near.Close()
	conn := &gatheringConn{Conn: near}
	got := make(chan string, 4)
	go func() {
		for {
			buffer := make([]byte, 64)
			n, err := far.Read(buffer)
			if err != nil {
				close(got)
				return
			}
			got <- string(buffer[:n])
		}
	}()

	conn.setGather(true)
	for _, part := range []string{"a", "b"} {
		if _, err := io.WriteString(conn, part); err != nil {
			t.Fatal(err)
		}
	}
	select {
	case early := <-got:
		t.Fatalf("%q left before its time", early)
	case <-time.After(20 * time.Millisecond):
	}
	conn.setGather(false)
	if _, err := io.WriteString(conn, "c"); err != nil {
		t.Fatal(err)
	}
	if all := <-got; all != "abc" {
		t.Fatalf("sent %q", all)
	}

	conn.setGather(true)
	_, _ = io.WriteString(conn, "d")
	if err := conn.flush(); err != nil {
		t.Fatal(err)
	}
	if last := <-got; last != "d" {
		t.Fatalf("flushed %q", last)
	}
	if _, err := io.WriteString(conn, "pong"); err != nil {
		t.Fatal(err)
	}
	if next := <-got; next != "pong" {
		t.Fatalf("a message after the flush was held back: %q", next)
	}
}
