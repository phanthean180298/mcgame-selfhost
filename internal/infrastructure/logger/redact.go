// Redaction applied to every log line, whatever handler wrote it.
// Password hashes inside RPC arguments are always hidden. In production every text argument and
// every chat message is replaced by its length, because it can hold private chat or personal data.
package logger

import (
	"fmt"
	"regexp"

	"go.uber.org/zap/zapcore"
)

var secretShape = regexp.MustCompile(`^[0-9a-fA-F]{32,128}$`)

var argumentKeys = map[string]bool{"args": true, "arg": true, "raw_args": true}

var chatKeys = map[string]bool{"message": true, "content": true}

var secretKeys = map[string]bool{
	"password": true, "password_arg": true, "pass_hash": true, "secret": true, "token": true, "ticket": true,
}

type redactingCore struct {
	zapcore.Core
	hideText bool
}

func (c *redactingCore) With(fields []zapcore.Field) zapcore.Core {
	return &redactingCore{Core: c.Core.With(c.redact(fields)), hideText: c.hideText}
}

func (c *redactingCore) Check(entry zapcore.Entry, checked *zapcore.CheckedEntry) *zapcore.CheckedEntry {
	if c.Enabled(entry.Level) {
		return checked.AddCore(entry, c)
	}
	return checked
}

func (c *redactingCore) Write(entry zapcore.Entry, fields []zapcore.Field) error {
	return c.Core.Write(entry, c.redact(fields))
}

func (c *redactingCore) redact(fields []zapcore.Field) []zapcore.Field {
	redacted := make([]zapcore.Field, len(fields))
	for i, field := range fields {
		redacted[i] = c.redactField(field)
	}
	return redacted
}

func (c *redactingCore) redactField(field zapcore.Field) zapcore.Field {
	switch {
	case secretKeys[field.Key]:
		return textField(field.Key, "<hidden>")
	case chatKeys[field.Key] && c.hideText:
		return textField(field.Key, "<hidden>")
	case argumentKeys[field.Key]:
		if field.Type == zapcore.StringType {
			return textField(field.Key, c.redactText(field.String))
		}
		field.Type = zapcore.ReflectType
		field.Interface = c.redactValue(field.Interface)
	}
	return field
}

func (c *redactingCore) redactValue(value any) any {
	switch v := value.(type) {
	case string:
		return c.redactText(v)
	case []any:
		out := make([]any, len(v))
		for i, entry := range v {
			out[i] = c.redactValue(entry)
		}
		return out
	case map[string]any:
		out := make(map[string]any, len(v))
		for key, entry := range v {
			if secretKeys[key] {
				out[key] = "<hidden>"
				continue
			}
			out[key] = c.redactValue(entry)
		}
		return out
	case nil, bool, int, int32, int64, uint32, uint64, float64:
		return v
	default:
		return fmt.Sprintf("<%T>", v)
	}
}

func (c *redactingCore) redactText(text string) string {
	if secretShape.MatchString(text) {
		return "<hidden>"
	}
	if c.hideText {
		return fmt.Sprintf("<text %d>", len(text))
	}
	return text
}

func textField(key string, text string) zapcore.Field {
	return zapcore.Field{Key: key, Type: zapcore.StringType, String: text}
}
