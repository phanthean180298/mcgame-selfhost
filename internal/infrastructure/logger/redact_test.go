// Tests that secrets and private text never reach the log output.
package logger

import (
	"bytes"
	"strings"
	"testing"

	"go.uber.org/zap"
	"go.uber.org/zap/zapcore"
)

func logged(hideText bool, fields ...zap.Field) string {
	var out bytes.Buffer
	encoder := zapcore.NewJSONEncoder(zap.NewProductionEncoderConfig())
	core := zapcore.NewCore(encoder, zapcore.AddSync(&out), zapcore.InfoLevel)
	zap.New(&redactingCore{Core: core, hideText: hideText}).With(fields...).Info("call", fields...)
	return out.String()
}

func TestRedact(t *testing.T) {
	hash := "5f4dcc3b5aa765d61d8327deb882cf99"
	fields := []zap.Field{
		zap.Any("args", []any{hash, "meet me at noon", 42.0, map[string]any{"password": "abc", "inner": []any{hash}}}),
		zap.String("message", "meet me at noon"),
		zap.Any("password_arg", "abc-secret"),
		zap.String("method", "chooseCharactor"),
	}
	for name, hide := range map[string]bool{"production": true, "development": false} {
		t.Run(name, func(t *testing.T) {
			out := logged(hide, fields...)
			for _, secret := range []string{hash, "abc"} {
				if strings.Contains(out, secret) {
					t.Fatalf("%q reached the log: %s", secret, out)
				}
			}
			if strings.Contains(out, "meet me") == hide {
				t.Fatalf("private text visible = %v: %s", !hide, out)
			}
			for _, kept := range []string{"42", "chooseCharactor"} {
				if !strings.Contains(out, kept) {
					t.Fatalf("%q is missing: %s", kept, out)
				}
			}
		})
	}
}
