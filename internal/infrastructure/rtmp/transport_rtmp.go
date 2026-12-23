// AMF0 over RTMPE. Messages are encoded by the caller, then queued; one goroutine per connection
// writes them in order. A player on a slow line therefore never holds up the player who sent the
// message, and one whose queue is full is disconnected.
package rtmp

import (
	"bytes"
	"context"
	"errors"
	"fmt"
	"sync"
	"time"

	"mcgame-server/internal/infrastructure/metrics"
	"mcgame-server/pkg/rtmp"
	rtmpmsg "mcgame-server/pkg/rtmp/message"

	"go.uber.org/zap"
)

const (
	outgoingQueueSize  = 1024
	outgoingWriteLimit = 30 * time.Second
)

var (
	errTransportClosed = errors.New("rtmp transport closed")
	errQueueFull       = errors.New("the client reads too slowly")
)

type outgoing struct {
	chunkStream int
	message     rtmpmsg.Message
	written     chan error
}

type RTMPTransport struct {
	conn    *rtmp.Conn
	logger  *zap.Logger
	queue   chan outgoing
	done    chan struct{}
	stop    sync.Once
	dropped func()
}

func NewRTMPTransport(conn *rtmp.Conn, logger *zap.Logger, dropped func()) *RTMPTransport {
	t := &RTMPTransport{
		conn:    conn,
		logger:  logger,
		queue:   make(chan outgoing, outgoingQueueSize),
		done:    make(chan struct{}),
		dropped: dropped,
	}
	go t.writeLoop()
	return t
}

func (t *RTMPTransport) Kind() string { return "rtmp" }

func (t *RTMPTransport) Close() error {
	t.stop.Do(func() { close(t.done) })
	return nil
}

func (t *RTMPTransport) writeLoop() {
	for {
		select {
		case <-t.done:
			return
		case next := <-t.queue:
			err := t.write(next)
			if next.written != nil {
				next.written <- err
			}
			if err != nil {
				_ = t.Close()
				t.dropped()
				return
			}
		}
	}
}

func (t *RTMPTransport) write(next outgoing) error {
	ctx, cancel := context.WithTimeout(context.Background(), outgoingWriteLimit)
	defer cancel()
	return t.conn.WriteSync(ctx, next.chunkStream, 0, &rtmp.ChunkMessage{StreamID: 0, Message: next.message})
}

func (t *RTMPTransport) push(next outgoing) error {
	select {
	case <-t.done:
		return errTransportClosed
	default:
	}
	select {
	case t.queue <- next:
		return nil
	default:
		_ = t.Close()
		metrics.ConnectionRefused("slow_reader")
		t.logger.Warn("Client disconnected, it reads too slowly")
		go t.dropped()
		return errQueueFull
	}
}

func (t *RTMPTransport) pushAndWait(ctx context.Context, chunkStream int, message rtmpmsg.Message) error {
	written := make(chan error, 1)
	if err := t.push(outgoing{chunkStream: chunkStream, message: message, written: written}); err != nil {
		return err
	}
	select {
	case err := <-written:
		return err
	case <-t.done:
		return errTransportClosed
	case <-ctx.Done():
		return ctx.Err()
	}
}

func command(method string, txID int64, body []byte) *rtmpmsg.CommandMessage {
	return &rtmpmsg.CommandMessage{
		CommandName:   method,
		TransactionID: txID,
		Encoding:      rtmpmsg.EncodingTypeAMF0,
		Body:          bytes.NewReader(body),
	}
}

func (t *RTMPTransport) WriteCommand(_ context.Context, method string, args []interface{}) error {
	body, err := encodeAMFBody(args)
	if err != nil {
		return err
	}
	return t.push(outgoing{chunkStream: 3, message: command(method, 0, body)})
}

func (t *RTMPTransport) WriteCommandSync(ctx context.Context, method string, args []interface{}) error {
	body, err := encodeAMFBody(args)
	if err != nil {
		return err
	}
	return t.pushAndWait(ctx, 3, command(method, 0, body))
}

func (t *RTMPTransport) WriteResult(_ context.Context, txID int64, result interface{}) error {
	body, err := encodeAMFResponseBody(result)
	if err != nil {
		return err
	}
	return t.push(outgoing{chunkStream: 3, message: command("_result", txID, body)})
}

func (t *RTMPTransport) WriteError(_ context.Context, txID int64, cause error) error {
	body, err := encodeAMFResponseBody(map[string]interface{}{
		"level":       "error",
		"code":        "NetConnection.Call.Failed",
		"description": PublicMessage(cause),
	})
	if err != nil {
		return err
	}
	return t.push(outgoing{chunkStream: 3, message: command("_error", txID, body)})
}

func (t *RTMPTransport) UnderlyingConn() *rtmp.Conn { return t.conn }

func (t *RTMPTransport) SendSetChunkSize(chunkSize uint32) error {
	if chunkSize < 1 || chunkSize > 0x7fffffff {
		return fmt.Errorf("invalid chunk size: %d (must be 1-2147483647)", chunkSize)
	}
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	return t.pushAndWait(ctx, 2, &rtmpmsg.SetChunkSize{ChunkSize: chunkSize})
}
