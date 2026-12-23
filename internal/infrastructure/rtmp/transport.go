// Open-sourced by BaoLT

// Transport abstracts the byte-level protocol that carries an RPC session.
// RTMPTransport (AMF0 over RTMPE) serves the Flash client, package play the browser client.
// Handlers and the dispatcher never see this interface.
package rtmp

import (
	"bytes"
	"context"
	"fmt"
	"io"

	"github.com/yutopp/go-amf0"
)

type Transport interface {
	WriteCommand(ctx context.Context, method string, args []interface{}) error
	WriteCommandSync(ctx context.Context, method string, args []interface{}) error
	WriteResult(ctx context.Context, txID int64, result interface{}) error
	WriteError(ctx context.Context, txID int64, err error) error
	Kind() string
	io.Closer
}

func encodeAMFBody(args []interface{}) ([]byte, error) {
	buf := new(bytes.Buffer)
	enc := amf0.NewEncoder(buf)
	if err := enc.Encode(nil); err != nil {
		return nil, fmt.Errorf("encode null cmd object: %w", err)
	}
	for i, a := range args {
		if err := enc.Encode(a); err != nil {
			return nil, fmt.Errorf("encode arg %d: %w", i, err)
		}
	}
	return buf.Bytes(), nil
}

func encodeAMFResponseBody(payload interface{}) ([]byte, error) {
	buf := new(bytes.Buffer)
	enc := amf0.NewEncoder(buf)
	if err := enc.Encode(nil); err != nil {
		return nil, fmt.Errorf("encode null cmd object: %w", err)
	}
	if err := enc.Encode(payload); err != nil {
		return nil, fmt.Errorf("encode result: %w", err)
	}
	return buf.Bytes(), nil
}
